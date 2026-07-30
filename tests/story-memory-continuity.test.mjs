// tests/story-memory-continuity.test.mjs
//
// Tests the Story Memory + Continuity Guardian feature using the exact
// scenario specified in the feature request (Sarah: 24->31, never-met
// Arjun -> remembers childhood summers, red jacket -> blue jacket,
// Mumbai -> Delhi).
//
// IMPORTANT LIMITATION, stated honestly: CreativeCouncilAI.jsx contains
// JSX and cannot be imported by plain Node (no transpiler available in
// this sandbox). The deterministic-check functions below are copied
// VERBATIM from that file (escapeRegex, COLOR_WORDS, runDeterministicContinuityChecks)
// so they can be executed directly and honestly, rather than re-implemented
// or merely eyeballed via tsc. The backend (mode="continuityCheck") tests
// below DO import and execute the real, unmodified backend file.
//
// Run with: node tests/story-memory-continuity.test.mjs

let passed = 0, failed = 0;
function assert(cond, label) { if (cond) { console.log(`  PASS  ${label}`); passed++; } else { console.log(`  FAIL  ${label}`); failed++; } }

process.env.ALLOWED_ORIGIN = "https://example.com";
process.env.WATSONX_API_KEY = "test-key";
process.env.WATSONX_PROJECT_ID = "test-project";
process.env.WATSONX_URL = "https://us-south.ml.cloud.ibm.com";

// --- verbatim copy from CreativeCouncilAI.jsx ---
const COLOR_WORDS = ["red", "blue", "green", "yellow", "black", "white", "brown", "gray", "grey", "purple", "orange", "pink", "gold", "silver"];
function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function runDeterministicContinuityChecks(storyMemory, newText) {
  const discrepancies = [];
  const text = newText || "";
  (storyMemory.characters || []).forEach((c) => {
    if (c.age == null) return;
    const re = new RegExp(`\\b${escapeRegex(c.name)}\\b[^.\\n]{0,25}?\\b(?:is|was|turns?|turned)\\b[^.\\n]{0,10}?\\b(\\d{1,3})\\b`, "i");
    const m = text.match(re);
    if (m) {
      const foundAge = parseInt(m[1], 10);
      if (foundAge !== c.age && foundAge > 0 && foundAge < 150) {
        discrepancies.push({
          key: `character-age:${c.name.toLowerCase()}`, category: "character", subject: c.name,
          established: `${c.name} is ${c.age}`, newDraft: `${c.name} is ${foundAge}`,
          why: `${c.name}'s age was previously established as ${c.age}; this draft states ${foundAge}.`,
          confidence: "deterministic",
        });
      }
    }
  });
  (storyMemory.objects || []).forEach((o) => {
    const storedColor = (o.details || []).map((d) => d.toLowerCase()).find((d) => COLOR_WORDS.includes(d));
    if (!storedColor) return;
    const nameRe = new RegExp(escapeRegex(o.name.split(" ").slice(-1)[0]), "i");
    const idx = text.search(nameRe);
    if (idx === -1) return;
    const windowText = text.slice(Math.max(0, idx - 40), idx + 40).toLowerCase();
    const foundColor = COLOR_WORDS.find((c) => c !== storedColor && windowText.includes(c));
    if (foundColor) {
      discrepancies.push({
        key: `object-detail:${o.name.toLowerCase()}`, category: "object", subject: o.name,
        established: `${o.name} is ${storedColor}`, newDraft: `Described as ${foundColor} near "${o.name}"`,
        why: `${o.name} was previously established as ${storedColor}; this draft describes it as ${foundColor}.`,
        confidence: "deterministic",
      });
    }
  });
  (storyMemory.locations || []).forEach((l) => {
    const re = new RegExp(`\\b${escapeRegex(l.name)}\\b`, "i");
    if (!re.test(text)) {
      discrepancies.push({
        key: `location:${l.name.toLowerCase()}`, category: "location", subject: l.name,
        established: `${l.name} was previously established`, newDraft: `"${l.name}" no longer appears in this draft`,
        why: `A previously established location no longer appears — worth checking whether that's intentional.`,
        confidence: "deterministic",
      });
    }
  });
  return discrepancies;
}

// --- the exact V1 Story Memory and V2 draft from the feature spec ---
const storyMemory = {
  characters: [{ name: "Sarah", age: 24, traits: ["photographer"], relationships: [{ person: "Arjun", type: "has never met" }] }],
  locations: [{ name: "Mumbai", details: [] }],
  objects: [{ name: "Red Jacket", details: ["red", "belongs to Sarah"] }],
  storyFacts: [],
  timeline: [],
};

const v2Draft = `INT. DELHI APARTMENT - DAY

Sarah is 31 now, though it feels like no time has passed.

SARAH
I remember the summer I spent with Arjun as kids. We used to climb the mango tree behind his house.

She pulls on her blue jacket and heads out into the Delhi evening.`;

console.log("1. Deterministic check catches the age discrepancy (24 -> 31)");
{
  const results = runDeterministicContinuityChecks(storyMemory, v2Draft);
  const ageHit = results.find((d) => d.key === "character-age:sarah");
  assert(!!ageHit, "age discrepancy detected");
  assert(ageHit?.established === "Sarah is 24" && ageHit?.newDraft === "Sarah is 31", "established vs new-draft values are correct");
}

console.log("\n2. Deterministic check catches the jacket color discrepancy (red -> blue)");
{
  const results = runDeterministicContinuityChecks(storyMemory, v2Draft);
  const objectHit = results.find((d) => d.key === "object-detail:red jacket");
  assert(!!objectHit, "object color discrepancy detected");
}

console.log("\n3. Deterministic check catches the location discrepancy (Mumbai no longer appears)");
{
  const results = runDeterministicContinuityChecks(storyMemory, v2Draft);
  const locationHit = results.find((d) => d.key === "location:mumbai");
  assert(!!locationHit, "location discrepancy detected (Mumbai absent from V2, Delhi now present)");
}

console.log("\n4. Deterministic check does NOT attempt the relationship contradiction (that's Granite's job)");
{
  const results = runDeterministicContinuityChecks(storyMemory, v2Draft);
  const relationshipHit = results.find((d) => d.category === "relationship");
  assert(!relationshipHit, "no relationship-category result from the deterministic layer — confirms the architecture split (semantic reasoning is NOT attempted with string matching)");
  assert(results.length === 3, `exactly 3 deterministic discrepancies found (age, object, location) — got ${results.length}`);
}

console.log("\n5. No contradictions: an unchanged script produces zero deterministic discrepancies");
{
  const cleanDraft = `INT. MUMBAI APARTMENT - DAY\n\nSarah, 24, adjusts her red jacket and looks out at Mumbai.`;
  const results = runDeterministicContinuityChecks(storyMemory, cleanDraft);
  assert(results.length === 0, "zero discrepancies when nothing actually changed");
}

console.log("\n6. Empty / very short new draft does not crash the checker (it may still correctly flag a now-missing location — that's not a bug, that's the location check doing its job)");
{
  let threw = false;
  let resultsEmpty, resultsShort;
  try {
    resultsEmpty = runDeterministicContinuityChecks(storyMemory, "");
    resultsShort = runDeterministicContinuityChecks(storyMemory, "hi");
  } catch (e) {
    threw = true;
  }
  assert(!threw, "no exception thrown for empty or very short input");
  assert(Array.isArray(resultsEmpty) && Array.isArray(resultsShort), "always returns an array, even for degenerate input");
}

console.log("\n7. No Story Memory at all -> function still runs safely on an empty memory shape");
{
  const emptyMemory = { characters: [], locations: [], objects: [], storyFacts: [], timeline: [] };
  assert(runDeterministicContinuityChecks(emptyMemory, v2Draft).length === 0, "empty story memory produces zero discrepancies, no crash");
}

console.log("\n8. 'Mark as Intentional' suppression logic: once a key is excepted, it's filtered out on a later (V3) run");
{
  const intentionalExceptions = [];
  // V2 run
  let results = runDeterministicContinuityChecks(storyMemory, v2Draft).filter((d) => !intentionalExceptions.includes(d.key));
  assert(results.length === 3, "V2: all 3 discrepancies shown before anything is marked intentional");
  // creator marks the age discrepancy as intentional (mirrors markDiscrepancyIntentional in ProjectWorkspace)
  const keyToExcept = "character-age:sarah";
  if (!intentionalExceptions.includes(keyToExcept)) intentionalExceptions.push(keyToExcept);
  assert(intentionalExceptions.length === 1, "exception recorded exactly once");
  // marking the same key again must not duplicate it (idempotency)
  if (!intentionalExceptions.includes(keyToExcept)) intentionalExceptions.push(keyToExcept);
  assert(intentionalExceptions.length === 1, "marking the same discrepancy intentional twice does not duplicate the exception");
  // V3 run against the SAME underlying text difference — age key must now be suppressed
  results = runDeterministicContinuityChecks(storyMemory, v2Draft).filter((d) => !intentionalExceptions.includes(d.key));
  assert(results.length === 2, "V3: the intentionally-accepted age discrepancy is no longer shown, the other 2 still are");
  assert(!results.some((d) => d.key === keyToExcept), "the specific excepted key is confirmed absent");
}

console.log("\n14. mode='extractMemory' returns structured Story Memory JSON from the real handler");
{
  const { default: handler } = await import("../api/analyze-script-watsonx.js");
  const realFetch = global.fetch;
  global.fetch = async (url) => {
    if (String(url).includes("iam.cloud.ibm.com")) return { ok: true, json: async () => ({ access_token: "fake-token", expires_in: 3600 }) };
    return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({
      characters: [{ name: "Sarah", age: 24, traits: ["photographer"], relationships: [{ person: "Arjun", type: "has never met" }] }],
      locations: [{ name: "Mumbai", details: [] }],
      objects: [{ name: "Red Jacket", details: ["red"] }],
      storyFacts: [], timeline: [],
    }) } }] }) };
  };
  function mockRes() { return { _status: 200, _body: null, status(c) { this._status = c; return this; }, setHeader() {}, json(b) { this._body = b; return this; }, end() { return this; } }; }
  const res = mockRes();
  await handler({ method: "POST", headers: { "x-forwarded-for": "7.7.7.7" }, body: { mode: "extractMemory", script: "INT. ROOM - DAY\n\nSARAH\nHello, I'm 24 and I've never met Arjun." } }, res);
  assert(res._status === 200, "extractMemory mode returns 200");
  const parsed = JSON.parse(res._body.result);
  assert(parsed.characters?.[0]?.name === "Sarah", "extracted character name reaches the response");
  global.fetch = realFetch;
}

console.log("\n15. mode='continuityCheck' returns the semantic relationship discrepancy the deterministic layer can't catch");
{
  const { default: handler } = await import("../api/analyze-script-watsonx.js");
  const realFetch = global.fetch;
  let capturedBody = null;
  global.fetch = async (url, opts) => {
    if (String(url).includes("iam.cloud.ibm.com")) return { ok: true, json: async () => ({ access_token: "fake-token", expires_in: 3600 }) };
    capturedBody = JSON.parse(opts.body);
    return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({
      discrepancies: [{ key: "relationship-sarah-arjun", category: "relationship", subject: "Sarah & Arjun", established: "Sarah has never met Arjun", newDraft: "Sarah remembers childhood summers with Arjun", why: "These appear to establish conflicting histories." }],
    }) } }] }) };
  };
  function mockRes() { return { _status: 200, _body: null, status(c) { this._status = c; return this; }, setHeader() {}, json(b) { this._body = b; return this; }, end() { return this; } }; }
  const res = mockRes();
  await handler({
    method: "POST", headers: { "x-forwarded-for": "8.8.8.8" },
    body: {
      mode: "continuityCheck",
      newScript: v2Draft,
      storyMemory: { characters: [{ name: "Sarah", relationships: [{ person: "Arjun", type: "has never met" }] }], storyFacts: [], timeline: [] },
      intentionalKeys: [],
    },
  }, res);
  assert(res._status === 200, "continuityCheck mode returns 200");
  const userMsg = capturedBody.messages.find((m) => m.role === "user").content;
  assert(userMsg.includes("has never met"), "established relationship fact reaches the outgoing prompt");
  const parsed = JSON.parse(res._body.result);
  assert(parsed.discrepancies?.[0]?.category === "relationship", "semantic relationship discrepancy comes back correctly — exactly the case a deterministic string check cannot catch");
  global.fetch = realFetch;
}

console.log("\n16. mode='continuityCheck' with an already-intentional key still forwards it so Granite is told to skip it");
{
  const { default: handler } = await import("../api/analyze-script-watsonx.js");
  const realFetch = global.fetch;
  let capturedBody = null;
  global.fetch = async (url, opts) => {
    if (String(url).includes("iam.cloud.ibm.com")) return { ok: true, json: async () => ({ access_token: "fake-token", expires_in: 3600 }) };
    capturedBody = JSON.parse(opts.body);
    return { ok: true, json: async () => ({ choices: [{ message: { content: '{"discrepancies":[]}' } }] }) };
  };
  function mockRes() { return { _status: 200, _body: null, status(c) { this._status = c; return this; }, setHeader() {}, json(b) { this._body = b; return this; }, end() { return this; } }; }
  const res = mockRes();
  await handler({
    method: "POST", headers: { "x-forwarded-for": "9.9.9.8" },
    body: { mode: "continuityCheck", newScript: v2Draft, storyMemory: { characters: [{ name: "Sarah", relationships: [{ person: "Arjun", type: "has never met" }] }], storyFacts: [], timeline: [] }, intentionalKeys: ["relationship-sarah-arjun"] },
  }, res);
  const userMsg = capturedBody.messages.find((m) => m.role === "user").content;
  assert(userMsg.includes("relationship-sarah-arjun"), "the intentional exception key is passed through to Granite so it isn't re-flagged");
  global.fetch = realFetch;
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
