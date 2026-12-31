// Checks of the API's front door over HTTP, without a database (run: pnpm test).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET ||= "test-secret-for-unit-tests";
process.env.BOT_LOG_SECRET = "bot-secret-for-tests";

const { default: app } = await import("../src/app.js");
let server, base;
before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test("API answers on its home address", async () => {
  const r = await fetch(base + "/");
  assert.equal(r.status, 200);
  assert.equal((await r.json()).success, true);
});

test("unknown addresses get 404", async () => {
  assert.equal((await fetch(base + "/no-such-page")).status, 404);
});

test("admin routes need a login", async () => {
  assert.equal((await fetch(base + "/api/v1/blogs/admin/all")).status, 401);
  assert.equal((await fetch(base + "/api/v1/blogs/admin/post/64b000000000000000000000")).status, 401);
});

test("bot logging needs the shared secret", async () => {
  const send = (headers = {}) => fetch(base + "/api/v1/analytics/bot", { method: "POST", headers: { "Content-Type": "text/plain", ...headers }, body: JSON.stringify({ ua: "curl/8", path: "/" }) });
  assert.equal((await send()).status, 401);
  assert.equal((await send({ "x-bot-log-secret": "wrong" })).status, 401);
  assert.equal((await send({ "x-bot-log-secret": "bot-secret-for-tests" })).status, 204);
});

test("API docs are available on a local machine", async () => {
  if (process.env.NODE_ENV === "production") return;
  assert.equal((await fetch(base + "/api-docs.json")).status, 200);
});
