# Working in this repository

- Node.js 22 or newer, no dependencies; do not add any without being asked.
- Money is always integer cents (`src/money.js`); never use floating-point amounts in logic.
- Every behaviour change needs a test in `test/` using `node:test` and `node:assert/strict`.
- Checks to run before reporting a result: `npm run lint` and `npm test`. CI runs the same two commands on every pull request.
- Keep modules small and pure; `src/order.js` composes the others.
