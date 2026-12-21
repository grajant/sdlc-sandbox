import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import net from "node:net";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { DEFAULT_HOST, DEFAULT_PORT, createServer, resolvePort } from "../src/server.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lines = [
  { sku: "A", unitPriceCents: 1000, quantity: 2 },
  { sku: "B", unitPriceCents: 550, quantity: 1 },
];

async function freePort() {
  const server = net.createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  const closed = once(server, "close");
  server.close();
  await closed;
  return port;
}

function spawnNpm(port) {
  const env = { ...process.env };
  if (port === undefined) delete env.PORT;
  else env.PORT = String(port);
  const child = spawn("npm", ["start"], {
    cwd: root,
    env,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr.on("data", (chunk) => {
    output += chunk;
  });
  child.output = () => output;
  return child;
}

async function stopNpm(child) {
  if (!child || child.exitCode !== null) return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    // The process group already exited.
  }
  await Promise.race([once(child, "exit"), new Promise((resolve) => setTimeout(resolve, 3000))]);
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    // Already gone.
  }
}

async function waitForHealth(port, child, timeout = 10000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`npm start exited early:\n${child.output()}`);
    try {
      const response = await fetch(`http://${DEFAULT_HOST}:${port}/health`);
      if (response.status === 200) return;
    } catch {
      // Not accepting connections yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`server did not start on ${DEFAULT_HOST}:${port}:\n${child.output()}`);
}

async function withServer(fn) {
  const server = createServer();
  server.listen(0, DEFAULT_HOST);
  await once(server, "listening");
  const { port } = server.address();
  try {
    await fn(port);
  } finally {
    const closed = once(server, "close");
    server.close();
    await closed;
  }
}

test("resolvePort uses PORT when set and defaults to 3000", () => {
  assert.equal(DEFAULT_PORT, 3000);
  assert.equal(resolvePort({}), 3000);
  assert.equal(resolvePort({ PORT: "4100" }), 4100);
  assert.throws(() => resolvePort({ PORT: "not-a-port" }), RangeError);
  assert.throws(() => resolvePort({ PORT: "70000" }), RangeError);
});

test("npm start listens on 127.0.0.1 at the port specified by PORT", async () => {
  const port = await freePort();
  const child = spawnNpm(port);
  try {
    await waitForHealth(port, child);
    const response = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(response.status, 200);
  } finally {
    await stopNpm(child);
  }
});

test("npm start defaults to port 3000 when PORT is unset", async () => {
  const child = spawnNpm(undefined);
  try {
    await waitForHealth(DEFAULT_PORT, child);
    const response = await fetch(`http://127.0.0.1:${DEFAULT_PORT}/health`);
    assert.equal(response.status, 200);
  } finally {
    await stopNpm(child);
  }
});

test("GET /health returns 200 with {status: ok}", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /application\/json/);
    assert.deepEqual(await response.json(), { status: "ok" });
  });
});

test("POST /orders/total returns orderTotal and itemCount for a valid request with discount", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines, discount: { type: "fixed", valueCents: 550 } }),
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /application\/json/);
    const body = await response.json();
    assert.equal(body.orderTotal, 2160);
    assert.equal(body.itemCount, 3);
    assert.equal(body.subtotalCents, 2550);
    assert.equal(body.discountedCents, 2000);
    assert.equal(body.taxCents, 160);
    assert.equal(body.totalCents, 2160);
  });
});

test("POST /orders/total accepts a request without a discount", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.orderTotal, 2754);
    assert.equal(body.itemCount, 3);
    assert.equal(body.subtotalCents, 2550);
    assert.equal(body.discountedCents, 2550);
    assert.equal(body.taxCents, 204);
    assert.equal(body.totalCents, 2754);
    assert.deepEqual(body.lines, lines);
  });
});

test("POST /orders/total applies the SAVE10 discount code rounded down to whole cents", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines, discountCode: "SAVE10" }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.orderTotal, 2479);
    assert.equal(body.itemCount, 3);
    assert.equal(body.subtotalCents, 2550);
    assert.equal(body.discountedCents, 2295);
    assert.equal(body.taxCents, 184);
    assert.equal(body.totalCents, 2479);
    assert.equal(body.totalFormatted, "$24.79");
  });
});

test("POST /orders/total applies the FLAT500 discount code without going below zero", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines, discountCode: "FLAT500" }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.orderTotal, 2214);
    assert.equal(body.subtotalCents, 2550);
    assert.equal(body.discountedCents, 2050);
    assert.equal(body.taxCents, 164);
    assert.equal(body.totalCents, 2214);

    const small = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines: [{ sku: "A", unitPriceCents: 300, quantity: 1 }], discountCode: "FLAT500" }),
    });
    assert.equal(small.status, 200);
    const smallBody = await small.json();
    assert.equal(smallBody.discountedCents, 0);
    assert.equal(smallBody.totalCents, 0);
  });
});

test("POST /orders/total rejects unknown or invalid discount codes with 400", async () => {
  await withServer(async (port) => {
    for (const discountCode of ["BOGUS", "save10", "FLAT100", "", 10]) {
      const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lines, discountCode }),
      });
      assert.equal(response.status, 400, `expected 400 for ${JSON.stringify(discountCode)}`);
      const body = await response.json();
      assert.equal(typeof body.error, "string");
      assert.match(body.error, /unknown discount code/);
    }
  });
});

test("POST /orders/total rejects a request supplying both discount and discountCode", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines, discount: { type: "fixed", valueCents: 550 }, discountCode: "SAVE10" }),
    });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(typeof body.error, "string");
  });
});

test("POST /orders/total returns 400 with an error message for invalid JSON", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(typeof body.error, "string");
    assert.ok(body.error.length > 0);
  });
});

test("POST /orders/total returns 400 with an error message when pricing rejects the lines", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines: [{ sku: "C", unitPriceCents: 100, quantity: 0 }] }),
    });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(typeof body.error, "string");
    assert.match(body.error, /invalid quantity for C/);
  });
});

test("POST /orders/total returns one merged line with summed quantity for duplicate same-price SKUs", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        lines: [
          { sku: "A", unitPriceCents: 1000, quantity: 1 },
          { sku: "A", unitPriceCents: 1000, quantity: 1 },
        ],
      }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body.lines, [{ sku: "A", unitPriceCents: 1000, quantity: 2 }]);
    assert.equal(body.itemCount, 2);
    assert.equal(body.subtotalCents, 2000);
    assert.equal(body.discountedCents, 2000);
    assert.equal(body.taxCents, 160);
    assert.equal(body.totalCents, 2160);
    assert.equal(body.orderTotal, 2160);
    assert.equal(body.totalFormatted, "$21.60");
  });
});

test("POST /orders/total merges duplicate SKU lines and totals the merged line", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        lines: [
          { sku: "A", unitPriceCents: 1000, quantity: 2 },
          { sku: "B", unitPriceCents: 550, quantity: 1 },
          { sku: "A", unitPriceCents: 1000, quantity: 3 },
        ],
      }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body.lines, [
      { sku: "A", unitPriceCents: 1000, quantity: 5 },
      { sku: "B", unitPriceCents: 550, quantity: 1 },
    ]);
    assert.equal(body.itemCount, 6);
    assert.equal(body.subtotalCents, 5550);
    assert.equal(body.discountedCents, 5550);
    assert.equal(body.taxCents, 444);
    assert.equal(body.totalCents, 5994);
    assert.equal(body.orderTotal, 5994);
  });
});

test("POST /orders/total rejects a duplicate SKU with conflicting unit prices as 400 naming the SKU", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        lines: [
          { sku: "A", unitPriceCents: 1000, quantity: 1 },
          { sku: "B", unitPriceCents: 550, quantity: 1 },
          { sku: "A", unitPriceCents: 1001, quantity: 2 },
        ],
      }),
    });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.deepEqual(Object.keys(body), ["error"]);
    assert.match(body.error, /A/);
    assert.equal("totalCents" in body, false);
  });
});

test("POST /orders/total rejects a merged quantity above the cap as 400 without success totals", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        lines: [
          { sku: "CAP", unitPriceCents: 100, quantity: 2627098 },
          { sku: "CAP", unitPriceCents: 100, quantity: 2 },
        ],
      }),
    });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.deepEqual(Object.keys(body), ["error"]);
    assert.equal(body.error, "quantity above 2627099 for CAP");
    assert.equal("totalCents" in body, false);
  });
});

test("POST /orders/total includes totalFormatted in USD by default", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines: [{ sku: "A", unitPriceCents: 900, quantity: 1 }] }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.totalFormatted, "$9.72");
    assert.equal(body.orderTotal, 972);
    assert.equal(body.itemCount, 1);
    assert.equal(body.subtotalCents, 900);
    assert.equal(body.discountedCents, 900);
    assert.equal(body.taxCents, 72);
    assert.equal(body.totalCents, 972);
  });
});

test("POST /orders/total formats totalFormatted in the requested currency", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines: [{ sku: "A", unitPriceCents: 900, quantity: 1 }], currency: "EUR" }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.totalFormatted, "\u20ac9.72");
    assert.equal(body.orderTotal, 972);
    assert.equal(body.itemCount, 1);
    assert.equal(body.subtotalCents, 900);
    assert.equal(body.discountedCents, 900);
    assert.equal(body.taxCents, 72);
    assert.equal(body.totalCents, 972);
  });
});

test("POST /orders/total returns 400 without totalFormatted when the currency is rejected", async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/orders/total`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines: [{ sku: "A", unitPriceCents: 900, quantity: 1 }], currency: "US" }),
    });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.deepEqual(Object.keys(body), ["error"]);
    assert.equal(typeof body.error, "string");
    assert.match(body.error, /US/);
    assert.match(body.error, /formatCents/);
    assert.equal("totalFormatted" in body, false);
  });
});

test("unknown paths return 404", async () => {
  await withServer(async (port) => {
    for (const pathname of ["/", "/unknown", "/orders", "/health/extra"]) {
      const response = await fetch(`http://127.0.0.1:${port}${pathname}`);
      assert.equal(response.status, 404, `expected 404 for ${pathname}`);
    }
  });
});
