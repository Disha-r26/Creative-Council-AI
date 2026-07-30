// tests/watsonx-backend.test.mjs
//
// Offline test harness for api/analyze-script-watsonx.js. Network access
// isn't available in the environment this was built in, so real calls to
// IBM's IAM/watsonx endpoints can't be made here — global.fetch is mocked
// instead so the handler's own logic (validation, error handling, response
// shaping) can be exercised and verified honestly, without pretending a
// live network test happened.
//
// Run with: node tests/watsonx-backend.test.mjs

process.env.ALLOWED_ORIGIN = "https://example.com";
process.env.WATSONX_API_KEY = "test-key";
process.env.WATSONX_PROJECT_ID = "test-project";
process.env.WATSONX_URL = "https://us-south.ml.cloud.ibm.com";

const { default: handler } = await import("../api/analyze-script-watsonx.js");

let passed = 0;
let failed = 0;

function mockRes() {
  return {
    _status: 200,
    _headers: {},
    _body: null,
    status(code) { this._status = code; return this; },
    setHeader(k, v) { this._headers[k] = v; },
    json(body) { this._body = body; return this; },
    end() { return this; },
  };
}

function assert(condition, label) {
  if (condition) {
    console.log(`  PASS  ${label}`);
    passed++;
  } else {
    console.log(`  FAIL  ${label}`);
    failed++;
  }
}

function validStructural() {
  return {
    scenes: 4,
    locations: 2,
    pages: 3,
    dialogueRatio: 55,
    actionRatio: 45,
    pacingLabel: "Moderately varied pacing",
    characters: [{ name: "REYES", count: 3 }, { name: "COLEMAN", count: 2 }],
  };
}

const validScript = `INT. FIRE STATION - NIGHT\n\nREYES stares at the phone.\n\nREYES\nSay that again.\n\nCOLEMAN\nWe're going back in.`;

console.log("\n1. Wrong HTTP method (GET) is rejected");
{
  const res = mockRes();
  await handler({ method: "GET", headers: {} }, res);
  assert(res._status === 405, "returns 405 for non-POST");
}

console.log("\n2. Malformed body (array instead of object) is rejected");
{
  const res = mockRes();
  await handler({ method: "POST", headers: {}, body: ["not", "an", "object"] }, res);
  assert(res._status === 400, "returns 400 for array body");
}

console.log("\n3. Missing script field is rejected");
{
  const res = mockRes();
  await handler({ method: "POST", headers: {}, body: { structural: validStructural() } }, res);
  assert(res._status === 400, "returns 400 when script is missing");
}

console.log("\n4. Too-short script is rejected");
{
  const res = mockRes();
  await handler({ method: "POST", headers: {}, body: { script: "hi", structural: validStructural() } }, res);
  assert(res._status === 400, "returns 400 for a 2-character script");
}

console.log("\n5. Oversized script (>200,000 chars) is rejected");
{
  const res = mockRes();
  const huge = "A".repeat(200001);
  await handler({ method: "POST", headers: {}, body: { script: huge, structural: validStructural() } }, res);
  assert(res._status === 413, "returns 413 for an oversized script");
}

console.log("\n6. Missing structural analysis is rejected");
{
  const res = mockRes();
  await handler({ method: "POST", headers: {}, body: { script: validScript } }, res);
  assert(res._status === 400, "returns 400 when structural is missing");
}

console.log("\n7. Rate limiting kicks in after the configured max");
{
  const realFetch = global.fetch;
  global.fetch = async (url) => {
    if (String(url).includes("iam.cloud.ibm.com")) {
      return { ok: true, json: async () => ({ access_token: "fake-token", expires_in: 3600 }) };
    }
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{"title":"TEST","logline":"A test.","round1":[],"round2":[],"conflict":"x","options":[],"recommendedOptionId":"A","scores":{}}' } }] }),
    };
  };
  let lastStatus = 200;
  for (let i = 0; i < 16; i++) {
    const res = mockRes();
    await handler({ method: "POST", headers: { "x-forwarded-for": "9.9.9.9" }, body: { script: validScript, structural: validStructural() } }, res);
    lastStatus = res._status;
  }
  assert(lastStatus === 429, "16th request from the same IP within the window is rate-limited (429)");
  global.fetch = realFetch;
}

console.log("\n8. Happy path: valid request returns a result and no secrets leak");
{
  const realFetch = global.fetch;
  global.fetch = async (url) => {
    if (String(url).includes("iam.cloud.ibm.com")) {
      return { ok: true, json: async () => ({ access_token: "super-secret-token-should-never-leak", expires_in: 3600 }) };
    }
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '{"title":"ASH LINE","logline":"A crew fights a fire that never wanted them.","round1":[{"speaker":"director","text":"Strong opening."}],"round2":[],"conflict":"Cost vs impact.","options":[{"id":"A","title":"Keep it","owner":"director","summary":"Keep as is.","pros":["Strong"],"cons":["Costly"]}],"recommendedOptionId":"A","scores":{"story":8,"characters":7,"dialogue":7,"visual":8,"production":5}}' } }],
      }),
    };
  };
  const res = mockRes();
  await handler({ method: "POST", headers: { origin: "https://example.com", "x-forwarded-for": "1.2.3.4" }, body: { script: validScript, structural: validStructural() } }, res);
  assert(res._status === 200, "returns 200 for a valid request");
  assert(typeof res._body?.result === "string" && res._body.result.length > 0, "response contains a result string");
  const bodyStr = JSON.stringify(res._body);
  assert(!bodyStr.includes("super-secret-token-should-never-leak"), "IAM bearer token is NOT present anywhere in the response body");
  assert(!bodyStr.includes("test-key"), "WATSONX_API_KEY is NOT present anywhere in the response body");
  assert(res._headers["Access-Control-Allow-Origin"] === "https://example.com", "CORS header reflects the allow-listed origin");
  assert(res._headers["Content-Security-Policy"] === "default-src 'none'", "CSP header is set");
  global.fetch = realFetch;
}

console.log("\n9. Provider failure (simulated 500 from watsonx) is handled safely");
{
  const realFetch = global.fetch;
  global.fetch = async (url) => {
    if (String(url).includes("iam.cloud.ibm.com")) {
      return { ok: true, json: async () => ({ access_token: "fake-token", expires_in: 3600 }) };
    }
    return { ok: false, status: 500, text: async () => "Internal provider error with sensitive stack trace" };
  };
  const res = mockRes();
  await handler({ method: "POST", headers: { "x-forwarded-for": "5.5.5.5" }, body: { script: validScript, structural: validStructural() } }, res);
  assert(res._status === 502, "returns 502 when the provider fails");
  assert(!JSON.stringify(res._body).includes("sensitive stack trace"), "raw provider error text is NOT leaked to the client");
  global.fetch = realFetch;
}

console.log("\n10. Creative Brief reaches the actual prompt sent to watsonx");
{
  const realFetch = global.fetch;
  let capturedChatBody = null;
  global.fetch = async (url, opts) => {
    if (String(url).includes("iam.cloud.ibm.com")) {
      return { ok: true, json: async () => ({ access_token: "fake-token", expires_in: 3600 }) };
    }
    capturedChatBody = JSON.parse(opts.body);
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{"title":"T","logline":"L","inferredGenre":null,"round1":[],"round2":[],"conflict":"c","options":[],"recommendedOptionId":null,"scores":{}}' } }] }),
    };
  };
  const res = mockRes();
  const creativeBrief = {
    contentType: "Film / Short Film",
    genres: ["Romance"],
    targetAudience: ["Young Adults"],
    tone: ["Emotional", "Lighthearted"],
    audienceFeeling: "Hopeful about relationships",
    goals: ["Tell a meaningful story", "Build strong characters"],
    specialConsiderations: "Focus on chemistry between the two leads",
  };
  await handler({ method: "POST", headers: { "x-forwarded-for": "2.2.2.2" }, body: { script: validScript, structural: validStructural(), creativeBrief } }, res);
  const userMsg = capturedChatBody.messages.find((m) => m.role === "user").content;
  assert(res._status === 200, "returns 200 with a creative brief attached");
  assert(userMsg.includes("CREATIVE INTENT"), "prompt includes a CREATIVE INTENT section");
  assert(userMsg.includes("Romance"), "genre from the brief reaches the prompt");
  assert(userMsg.includes("Focus on chemistry between the two leads"), "special considerations reach the prompt");
  assert(userMsg.includes("chemistry"), "contextual romance guidance is included");
  global.fetch = realFetch;
}

console.log("\n11. genreUnknown flag reaches the prompt and asks for inference, not a fabricated creator genre");
{
  const realFetch = global.fetch;
  let capturedChatBody = null;
  global.fetch = async (url, opts) => {
    if (String(url).includes("iam.cloud.ibm.com")) return { ok: true, json: async () => ({ access_token: "fake-token", expires_in: 3600 }) };
    capturedChatBody = JSON.parse(opts.body);
    return { ok: true, json: async () => ({ choices: [{ message: { content: '{"title":"T","logline":"L","inferredGenre":{"value":"Romantic Drama","note":"Two leads reconcile after loss."},"round1":[],"round2":[],"conflict":"c","options":[],"recommendedOptionId":null,"scores":{}}' } }] }) };
  };
  const res = mockRes();
  await handler({ method: "POST", headers: { "x-forwarded-for": "3.3.3.3" }, body: { script: validScript, structural: validStructural(), creativeBrief: { genreUnknown: true } } }, res);
  const userMsg = capturedChatBody.messages.find((m) => m.role === "user").content;
  assert(userMsg.includes("infer the most likely genre"), "prompt asks the model to infer, not assume a creator selection");
  const parsedResult = JSON.parse(res._body.result);
  assert(parsedResult.inferredGenre?.value === "Romantic Drama", "inferredGenre round-trips through the response");
  global.fetch = realFetch;
}

console.log("\n12. Oversized/malformed creative brief fields are sanitized, not trusted as-is");
{
  const realFetch = global.fetch;
  let capturedChatBody = null;
  global.fetch = async (url, opts) => {
    if (String(url).includes("iam.cloud.ibm.com")) return { ok: true, json: async () => ({ access_token: "fake-token", expires_in: 3600 }) };
    capturedChatBody = JSON.parse(opts.body);
    return { ok: true, json: async () => ({ choices: [{ message: { content: '{"title":"T","logline":"L","inferredGenre":null,"round1":[],"round2":[],"conflict":"c","options":[],"recommendedOptionId":null,"scores":{}}' } }] }) };
  };
  const res = mockRes();
  const hugeText = "X".repeat(5000);
  await handler({
    method: "POST",
    headers: { "x-forwarded-for": "4.4.4.4" },
    body: {
      script: validScript,
      structural: validStructural(),
      creativeBrief: {
        specialConsiderations: hugeText,
        goals: Array.from({ length: 50 }, (_, i) => `goal-${i}`),
        genres: 12345, // wrong type entirely
      },
    },
  }, res);
  assert(res._status === 200, "malformed brief does not crash the request (degrades safely)");
  const userMsg = capturedChatBody.messages.find((m) => m.role === "user").content;
  assert(!userMsg.includes(hugeText), "oversized specialConsiderations text is truncated before reaching the prompt");
  const goalsLine = userMsg.split("\n").find((l) => l.startsWith("Primary Goals:"));
  assert(goalsLine && goalsLine.split(",").length <= 8, "goals array is capped, not passed through unbounded");
  global.fetch = realFetch;
}

console.log("\n13. No Creative Brief (skipped) still analyzes normally");
{
  const realFetch = global.fetch;
  global.fetch = async (url) => {
    if (String(url).includes("iam.cloud.ibm.com")) return { ok: true, json: async () => ({ access_token: "fake-token", expires_in: 3600 }) };
    return { ok: true, json: async () => ({ choices: [{ message: { content: '{"title":"T","logline":"L","inferredGenre":null,"round1":[{"speaker":"director","text":"x"}],"round2":[],"conflict":"c","options":[],"recommendedOptionId":null,"scores":{}}' } }] }) };
  };
  const res = mockRes();
  await handler({ method: "POST", headers: { "x-forwarded-for": "6.6.6.6" }, body: { script: validScript, structural: validStructural() } }, res);
  assert(res._status === 200, "no creativeBrief field at all still returns 200");
  global.fetch = realFetch;
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
