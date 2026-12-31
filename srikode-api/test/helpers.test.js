// Quick checks of the API's small building blocks (run: pnpm test). No database needed.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET ||= "test-secret-for-unit-tests";

const { checkForm } = await import("../src/utils/formCheck.js");
const { validId } = await import("../src/middlewares/validId.js");
const { makePreviewToken, checkPreviewToken } = await import("../src/utils/previewToken.js");
const { newsletterToken, verifyNewsletterToken } = await import("../src/utils/newsletterToken.js");
const { classifyBot, visitorHash, istDay } = await import("../src/utils/visitorInfo.js");

test("form check accepts a normal message", () => {
  assert.equal(checkForm({ name: "Asha", email: "asha@example.com", text: "Nice post" }), null);
});

test("form check catches empty, odd and too-long input", () => {
  assert.match(checkForm({ name: "", email: "a@b.co", text: "x" }), /fill in every field/);
  assert.match(checkForm({ name: "A", email: "not-an-email", text: "x" }), /valid email/);
  assert.match(checkForm({ name: { $gt: "" }, email: "a@b.co", text: "x" }), /fill in every field/);
  assert.match(checkForm({ name: "A", email: "a@b.co", text: "x".repeat(5001) }), /too long/);
  assert.match(checkForm({ name: "A", email: "a@b.co", subject: "s".repeat(201), message: "m" }), /subject is too long/);
});

test("id check lets real ids through and stops malformed ones", () => {
  const run = (id) => {
    let status = null, nexted = false;
    const res = { status(c) { status = c; return this; }, json() { return this; } };
    validId({}, res, () => { nexted = true; }, id);
    return { status, nexted };
  };
  assert.deepEqual(run("64b000000000000000000000"), { status: null, nexted: true });
  assert.equal(run("not-an-id").status, 400);
  assert.equal(run("123").status, 400);
});

test("preview links work for their own post only", () => {
  const t = makePreviewToken("post-1");
  assert.ok(checkPreviewToken("post-1", t));
  assert.ok(!checkPreviewToken("post-2", t));
  assert.ok(!checkPreviewToken("post-1", t + "x"));
  assert.ok(!checkPreviewToken("post-1", makePreviewToken("post-1", -1)), "expired link");
});

test("newsletter links work for their own email only", () => {
  const t = newsletterToken("Reader@Example.com ");
  assert.ok(verifyNewsletterToken("reader@example.com", t), "case and spaces don't matter");
  assert.ok(!verifyNewsletterToken("other@example.com", t));
});

test("bots are recognised, people are not", () => {
  assert.ok(classifyBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"));
  assert.ok(!classifyBot("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"));
});

test("visitor id changes every day and never contains the IP", () => {
  const a = visitorHash("203.0.113.9", "UA", "2026-12-30");
  const b = visitorHash("203.0.113.9", "UA", "2026-12-31");
  assert.notEqual(a, b);
  assert.ok(!a.includes("203"));
  assert.equal(istDay(new Date("2026-12-31T20:00:00Z")), "2027-01-01", "days follow Indian time");
});
