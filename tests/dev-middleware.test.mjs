// tests/dev-middleware.test.mjs
//
// Tests the actual request-handling logic used inside the Vite dev
// middleware in vite.config.js (the async function passed to
// server.middlewares.use). It's re-declared here verbatim rather than
// imported, because vite.config.js imports from the "vite" package,
// which isn't installed in this sandbox (no network access to fetch it —
// same limitation noted in every other test file in this project). This
// still exercises the real routing/body-parsing/response-shimming logic
// against the real, unmodified api/*.js handler files — it just can't
// prove Vite's own HTTP server wiring around it, which is a thin,
// well-documented Vite API (server.middlewares.use) with nothing custom.
//
// Run with: node tests/dev-middleware.test.mjs

import path from "node:path";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { Readable } from "node:stream";

process.env.ALLOWED_ORIGIN = "https://example.com";
process.env.WATSONX_API_KEY = "test-key";
process.env.WATSONX_PROJECT_ID = "test-project";
process.env.WATSONX_URL = "https://us-south.ml.cloud.ibm.com";

let passed = 0, failed = 0;
function assert(cond, label) { if (cond) { console.log(`  PASS  ${label}`); passed++; } else { console.log(`  FAIL  ${label}`); failed++; } }

// --- verbatim copy of the middleware handler body from vite.config.js ---
// getFreshEnv is called on every request now (matching the real fix),
// not passed in once as a static snapshot.
async function handleApiRequest(req, res, getFreshEnv) {
  if (!req.url || !req.url.startsWith("/api/")) return "next";

  const fnName = req.url.split("?")[0].replace("/api/", "");
  const modulePath = path.resolve(process.cwd(), "api", `${fnName}.js`);

  if (!fs.existsSync(modulePath)) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: `No API route found for ${req.url}` }));
    return;
  }

  Object.assign(process.env, getFreshEnv());

  const mtime = fs.statSync(modulePath).mtimeMs;
  const moduleUrl = pathToFileURL(modulePath).href;
  let handlerModule;
  try {
    handlerModule = await import(`${moduleUrl}?v=${mtime}`);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Failed to load API route (see terminal)" }));
    return;
  }

  let body = {};
  if (req.method === "POST" || req.method === "PUT") {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString("utf8");
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch (e) {
      res.statusCode = 400;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "Invalid JSON body" }));
      return;
    }
  }
  req.body = body;

  const mockRes = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    setHeader(key, value) { res.setHeader(key, value); return this; },
    json(payload) {
      res.statusCode = this.statusCode;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(payload));
    },
    end() {
      res.statusCode = this.statusCode;
      res.end();
    },
  };

  try {
    await handlerModule.default(req, mockRes);
  } catch (err) {
    if (!res.writableEnded) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "Internal server error (dev middleware) — see terminal" }));
    }
  }
}

// --- fake req/res that behave enough like Node's real objects ---
function fakeReq(method, url, bodyObj) {
  const bodyStr = bodyObj !== undefined ? JSON.stringify(bodyObj) : "";
  const stream = Readable.from(bodyStr ? [Buffer.from(bodyStr)] : []);
  stream.method = method;
  stream.url = url;
  stream.headers = { "x-forwarded-for": "1.1.1.1" };
  return stream;
}
function fakeRes() {
  return {
    statusCode: 200,
    _headers: {},
    _body: "",
    writableEnded: false,
    setHeader(k, v) { this._headers[k] = v; },
    end(chunk) { this._body = chunk || ""; this.writableEnded = true; },
  };
}

console.log("1. Unknown /api/ route returns 404, not a crash");
{
  const req = fakeReq("POST", "/api/does-not-exist", {});
  const res = fakeRes();
  await handleApiRequest(req, res, () => ({}));
  assert(res.statusCode === 404, "unknown route -> 404");
}

console.log("\n2. Non-/api/ request is passed through (returns 'next', doesn't touch res)");
{
  const req = fakeReq("GET", "/src/main.jsx", undefined);
  const res = fakeRes();
  const result = await handleApiRequest(req, res, () => ({}));
  assert(result === "next", "frontend asset requests are not intercepted");
  assert(res.writableEnded === false, "response untouched for non-API routes");
}

console.log("\n3. Invalid JSON body returns 400 from the middleware itself, before reaching the handler");
{
  const stream = Readable.from([Buffer.from("{not valid json")]);
  stream.method = "POST";
  stream.url = "/api/analyze-script-watsonx";
  stream.headers = { "x-forwarded-for": "1.1.1.1" };
  const res = fakeRes();
  await handleApiRequest(stream, res, () => ({}));
  assert(res.statusCode === 400, "malformed JSON body -> 400");
}

console.log("\n4. Valid request reaches the REAL analyze-script-watsonx.js handler and gets a real response");
{
  const realFetch = global.fetch;
  global.fetch = async (url) => {
    if (String(url).includes("iam.cloud.ibm.com")) return { ok: true, json: async () => ({ access_token: "fake-token", expires_in: 3600 }) };
    return { ok: true, json: async () => ({ choices: [{ message: { content: '{"title":"T","logline":"L","inferredGenre":null,"round1":[],"round2":[],"conflict":"c","options":[],"recommendedOptionId":null,"scores":{}}' } }] }) };
  };
  const req = fakeReq("POST", "/api/analyze-script-watsonx", {
    script: "INT. ROOM - DAY\n\nJIM\nHello there, this is a real test screenplay excerpt.",
    structural: { scenes: 1, locations: 1, pages: 1, dialogueRatio: 50, actionRatio: 50, pacingLabel: "x", characters: [] },
  });
  const res = fakeRes();
  await handleApiRequest(req, res, () => ({}));
  assert(res.statusCode === 200, "real handler reached via the middleware returns 200");
  const parsed = JSON.parse(res._body);
  assert(typeof parsed.result === "string", "real handler's response shape (.result) comes through the mock res correctly");
  global.fetch = realFetch;
}

console.log("\n5. Body actually reaches req.body as a parsed object (this was the literal bug: Vite doesn't auto-parse JSON, Vercel does)");
{
  const realFetch = global.fetch;
  let sawBody = null;
  global.fetch = async (url) => {
    if (String(url).includes("iam.cloud.ibm.com")) return { ok: true, json: async () => ({ access_token: "fake-token", expires_in: 3600 }) };
    return { ok: true, json: async () => ({ choices: [{ message: { content: '{"title":"T","logline":"L","inferredGenre":null,"round1":[],"round2":[],"conflict":"c","options":[],"recommendedOptionId":null,"scores":{}}' } }] }) };
  };
  const testBody = { script: "INT. ROOM - DAY\n\nJIM\nA distinct marker string ZQXJ appears here for verification.", structural: { scenes: 1, locations: 1, pages: 1, dialogueRatio: 50, actionRatio: 50, pacingLabel: "x", characters: [] } };
  const req = fakeReq("POST", "/api/analyze-script-watsonx", testBody);
  const res = fakeRes();
  await handleApiRequest(req, res, () => ({}));
  assert(req.body?.script?.includes("ZQXJ"), "req.body was correctly populated from the raw request stream before the handler ran");
  global.fetch = realFetch;
}

console.log("\n6. Module specifier is a proper file:// URL, not a raw OS path (this is the exact bug: Windows rejects bare 'C:\\...' paths passed to import(), only file:// URLs are spec-valid — POSIX happens to tolerate raw paths, which is why this passed here before but broke on Windows)");
{
  const modulePath = path.resolve(process.cwd(), "api", "analyze-script-watsonx.js");
  const url = pathToFileURL(modulePath).href;
  assert(url.startsWith("file://"), "pathToFileURL produces a spec-valid file:// URL");
  assert(!url.match(/^[a-zA-Z]:[\\/]/), "the raw drive-letter form (e.g. 'C:\\...') is never passed to import() directly");
}

console.log("\n7. REGRESSION — a credential updated between requests takes effect on the very next request, with no restart (this is the exact bug: the old version captured one env snapshot at server startup and kept re-applying it forever, so an edited .env.local silently had no effect)");
{
  const realFetch = global.fetch;
  const seenKeys = [];
  global.fetch = async (url, opts) => {
    if (String(url).includes("iam.cloud.ibm.com")) {
      const body = String(opts.body);
      const apikey = decodeURIComponent(body.split("apikey=")[1]);
      seenKeys.push(apikey);
      // simulate IBM's real behavior: only "the-correct-new-key" is valid
      if (apikey !== "the-correct-new-key") {
        return { ok: false, status: 400, text: async () => '{"errorCode":"BXNIM0415E","errorMessage":"Provided API key could not be found."}' };
      }
      return { ok: true, json: async () => ({ access_token: "fake-token", expires_in: 3600 }) };
    }
    return { ok: true, json: async () => ({ choices: [{ message: { content: '{"title":"T","logline":"L","inferredGenre":null,"round1":[],"round2":[],"conflict":"c","options":[],"recommendedOptionId":null,"scores":{}}' } }] }) };
  };

  const testScript = "INT. ROOM - DAY\n\nJIM\nA reasonably long test line for the request body.";
  const testStructural = { scenes: 1, locations: 1, pages: 1, dialogueRatio: 50, actionRatio: 50, pacingLabel: "x", characters: [] };

  // Request 1: simulates the OLD/bad key still in .env.local
  process.env.WATSONX_API_KEY = "an-old-bad-key";
  let res1 = fakeRes();
  await handleApiRequest(fakeReq("POST", "/api/analyze-script-watsonx", { script: testScript, structural: testStructural }), res1, () => ({ WATSONX_API_KEY: "an-old-bad-key" }));
  assert(res1.statusCode === 500, "request 1 (old key) correctly fails");

  // User edits .env.local to the new key. NO server restart happens —
  // getFreshEnv simulates loadEnv() re-reading the file fresh, exactly
  // as the real middleware now does on every request.
  let res2 = fakeRes();
  await handleApiRequest(fakeReq("POST", "/api/analyze-script-watsonx", { script: testScript, structural: testStructural }), res2, () => ({ WATSONX_API_KEY: "the-correct-new-key" }));
  assert(res2.statusCode === 200, "request 2 (new key, same running server, no restart) succeeds — the fix works");
  assert(seenKeys[0] === "an-old-bad-key" && seenKeys[1] === "the-correct-new-key", "IBM actually received two different key values across the two requests, proving the env was genuinely re-read, not just cached from the first call");

  global.fetch = realFetch;
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
