// Quick offline sanity check for the optional dev backend (Anthropic).
// Same mocking approach as the watsonx test — no real network calls.
process.env.ALLOWED_ORIGIN = "https://example.com";
process.env.ANTHROPIC_API_KEY = "test-key";

const { default: handler } = await import("../api/analyze-script.js");

let passed = 0, failed = 0;
function mockRes() {
  return { _status: 200, _headers: {}, _body: null,
    status(c) { this._status = c; return this; },
    setHeader(k, v) { this._headers[k] = v; },
    json(b) { this._body = b; return this; }, end() { return this; } };
}
function assert(cond, label) { if (cond) { console.log(`  PASS  ${label}`); passed++; } else { console.log(`  FAIL  ${label}`); failed++; } }

console.log("1. Wrong method rejected");
{ const res = mockRes(); await handler({ method: "GET", headers: {} }, res); assert(res._status === 405, "405 for GET"); }

console.log("2. Oversized script rejected");
{ const res = mockRes(); await handler({ method: "POST", headers: {}, body: { script: "A".repeat(200001), structural: { scenes:1, locations:1, pages:1, dialogueRatio:50, actionRatio:50, pacingLabel:"x", characters:[] } } }, res); assert(res._status === 413, "413 for oversized"); }

console.log("3. Happy path with mocked Anthropic response, no key leak");
{
  const realFetch = global.fetch;
  global.fetch = async () => ({ ok: true, json: async () => ({ content: [{ text: '{"title":"T","logline":"L","round1":[],"round2":[],"conflict":"c","options":[],"recommendedOptionId":"A","scores":{}}' }] }) });
  const res = mockRes();
  await handler({ method: "POST", headers: { origin: "https://example.com" }, body: { script: "INT. ROOM - DAY\n\nJIM\nHello there friend.", structural: { scenes:1, locations:1, pages:1, dialogueRatio:50, actionRatio:50, pacingLabel:"x", characters:[] } } }, res);
  assert(res._status === 200, "200 OK");
  assert(!JSON.stringify(res._body).includes("test-key"), "API key not leaked in response");
  global.fetch = realFetch;
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
