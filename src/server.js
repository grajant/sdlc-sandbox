import http from "node:http";
import { pathToFileURL } from "node:url";
import { itemCount, mergeLines } from "./cart.js";
import { discountForCode } from "./discounts.js";
import { formatCents } from "./money.js";
import { orderTotal } from "./order.js";

export const DEFAULT_HOST = "127.0.0.1";
export const DEFAULT_PORT = 3000;

export function resolvePort(env = process.env) {
  const raw = env.PORT;
  if (raw === undefined || raw === "") return DEFAULT_PORT;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new RangeError(`invalid PORT: ${raw}`);
  }
  return port;
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", `http://${req.headers.host ?? DEFAULT_HOST}`);

      if (req.method === "GET" && url.pathname === "/health") {
        sendJson(res, 200, { status: "ok" });
        return;
      }

      if (req.method === "POST" && url.pathname === "/orders/total") {
        let payload;
        try {
          payload = JSON.parse(await readBody(req));
        } catch {
          sendJson(res, 400, { error: "invalid JSON body" });
          return;
        }

        try {
          if (!payload || typeof payload !== "object" || !Array.isArray(payload.lines)) {
            throw new RangeError("lines must be an array");
          }
          const hasDiscountCode = payload.discountCode !== undefined && payload.discountCode !== null;
          if (hasDiscountCode && payload.discount !== undefined && payload.discount !== null) {
            throw new RangeError("provide either discount or discountCode, not both");
          }
          const options = {
            discount: hasDiscountCode ? discountForCode(payload.discountCode) : payload.discount ?? null,
          };
          if (payload.taxRate !== undefined) options.taxRate = payload.taxRate;
          const lines = mergeLines(payload.lines);
          const totals = orderTotal(lines, options);
          const count = itemCount(lines);
          const totalFormatted = formatCents(totals.totalCents, payload.currency ?? "USD");
          sendJson(res, 200, {
            orderTotal: totals.totalCents,
            itemCount: count,
            subtotalCents: totals.subtotalCents,
            discountedCents: totals.discountedCents,
            taxCents: totals.taxCents,
            totalCents: totals.totalCents,
            totalFormatted,
            lines,
          });
        } catch (error) {
          sendJson(res, 400, { error: error instanceof Error ? error.message : String(error) });
        }
        return;
      }

      sendJson(res, 404, { error: "not found" });
    } catch {
      sendJson(res, 500, { error: "internal server error" });
    }
  });
}

export function startServer({ env = process.env, port = resolvePort(env) } = {}) {
  const server = createServer();
  server.listen(port, DEFAULT_HOST);
  return server;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const server = startServer();
  server.on("listening", () => {
    const address = server.address();
    console.log(`listening on http://${DEFAULT_HOST}:${address.port}`);
  });
}
