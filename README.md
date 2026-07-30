# Creative Council AI

An AI production council for screenwriters — five expert perspectives (Director, Writer,
Producer, Cinematographer, Composer), deterministic structural analysis, a revision
workflow with version comparison, an optional Creative Brief, and Story Memory +
Continuity Guardian for cross-draft consistency.

## Project structure

```
.
├── index.html                    # Vite entry HTML
├── vite.config.js                # Vite + React plugin
├── tailwind.config.js            # Tailwind (scans index.html + src/**)
├── postcss.config.js             # Tailwind/autoprefixer pipeline
├── jsconfig.json                 # Editor path awareness (@/* -> src/*)
├── vercel.json                   # Deployment config (Node.js runtime is Vercel's default — no explicit runtime pin needed)
├── package.json
├── .env.example                  # Copy to .env.local, fill in real values, never commit the real file
├── src/
│   ├── main.jsx                  # React entry point
│   ├── App.jsx                   # Mounts the existing CreativeCouncilAI component
│   ├── CreativeCouncilAI.jsx     # Your existing component — content unchanged except one necessary flip (see below)
│   └── index.css                 # Tailwind directives
├── api/
│   ├── analyze-script-watsonx.js # PRODUCTION backend — IBM watsonx.ai / Granite
│   └── analyze-script.js         # OPTIONAL dev/testing backend — Anthropic
└── tests/
    ├── watsonx-backend.test.mjs
    ├── anthropic-backend.test.mjs
    └── story-memory-continuity.test.mjs
```

## The one necessary change to your existing file

`src/CreativeCouncilAI.jsx` had two constants set for running *inside a Claude.ai
artifact* specifically (`USE_DIRECT_ANTHROPIC_CALL = true` and `API_ENDPOINT` pointing
directly at Anthropic). That mode only works inside Claude.ai's sandbox, which proxies
the call securely with no key in the browser. Outside that sandbox — i.e. as a real
standalone app — that path cannot work at all (the browser has no key, and Anthropic's
API blocks direct browser-origin requests). Per your own instruction to change existing
files "unless absolutely necessary," this was necessary: both constants are now flipped
to use your own `/api/analyze-script-watsonx` backend by default. Nothing else in the
file was touched.

## Running it

### 1. Install dependencies

```bash
npm install
```

### 2. Run it

```bash
npm run dev
```

Opens at `http://localhost:5173`. A dev-only middleware in `vite.config.js` now runs
your `api/*.js` handlers directly inside the Vite dev server, so the frontend **and**
the Council/Story Memory/Continuity AI calls all work from this one command — no
separate backend process, no Vercel CLI needed for local development. Frontend and API
are same-origin during dev, so CORS doesn't come into play locally.

Set `.env.local` first (copy from `.env.example`) so the handlers have real credentials
to work with — see the table below.

This middleware is dev-only: Vercel ignores `vite.config.js` entirely in production and
runs `api/*.js` through its own real serverless runtime, unchanged.

### 3. Optional: test with the exact Vercel runtime locally

If you want to sanity-check against Vercel's actual serverless environment before
deploying (rather than the dev middleware above):

```bash
npm install -g vercel
vercel dev
```

### 4. Deploy

Push to a git repo and import it in Vercel, or run `vercel` from this directory. Vercel
auto-detects the Vite framework and the `/api` folder — no extra configuration needed
beyond the environment variables below.

## Environment variables

Copy `.env.example` to `.env.local` for local `vercel dev`, or set these in your Vercel
project's dashboard for deployment. None of these are ever read by frontend code —
they're used exclusively inside the `api/` files, server-side only.

| Variable | Required for | Notes |
|---|---|---|
| `WATSONX_API_KEY` | Production backend | IBM Cloud API key |
| `WATSONX_PROJECT_ID` | Production backend | Your watsonx.ai project ID |
| `WATSONX_URL` | Production backend | Region endpoint, e.g. `https://us-south.ml.cloud.ibm.com` |
| `GRANITE_MODEL_ID` | Production backend | Optional, has a default — verify it's current in your project's model catalog |
| `ALLOWED_ORIGIN` | Both backends | CORS allow-list, your real frontend origin |
| `ANTHROPIC_API_KEY` | Optional dev backend only | Only needed if you switch `API_ENDPOINT` to `/api/analyze-script` |

## Tests

```bash
npm test
```

Runs all three offline test suites (network calls are mocked — see each test file's
header comment for why: this project's own build environment has no internet access,
so these test the real request/response/validation logic without depending on it).

## Verification performed before delivery (and what couldn't be)

- ✅ All `.json` config files parsed and validated.
- ✅ All `.jsx`/`.js` source and config files syntax-checked with a real JSX-aware parser (zero errors).
- ✅ `npm test` executed for real in this exact project structure — 28/28 passing (including the new dev-middleware test, run directly against the real, unmodified `api/analyze-script-watsonx.js`).
- ✅ The dev middleware's actual request-handling logic (routing, JSON body parsing, response shimming) was tested in isolation and confirmed to correctly reach the real API handler and get a real response back.
- ✅ Vercel's current documented behavior was checked before writing `vercel.json`: Node.js is the default runtime for `/api` with zero extra config, and the classic `(req, res)` handler signature your files already use remains fully supported — so no API file changes were needed for Vercel compatibility.
- ❌ **`npm install` could not be run against the real npm registry**, and **the actual Vite dev server could not be booted** — this sandbox has no network access (confirmed with a direct registry ping, which returned a 403), so `vite` itself isn't installed here. The middleware logic was verified by extracting and executing it directly against the real handler files instead (see `tests/dev-middleware.test.mjs`), which is a strong but not complete substitute for actually running `npm run dev` yourself. Please run it and confirm the Submit-to-council flow works end to end — that's the one thing here I genuinely cannot pre-verify.

## How IBM Bob Was Used

IBM Bob was used as an AI development assistant during the development of Creative Council AI. All of Bob's contributions were performed in read-only or advisory capacity — no application code, UI, or functionality was modified by Bob.

### 1. Codebase Exploration

Bob inspected the full project structure and read every relevant source file before providing any recommendations. This included:

- The React/Vite frontend (`src/CreativeCouncilAI.jsx`, `src/App.jsx`, `src/main.jsx`)
- Both backend serverless functions (`api/analyze-script-watsonx.js`, `api/analyze-script.js`)
- The Vite dev middleware (`vite.config.js`)
- Story Memory and Continuity Guardian logic
- `localStorage`-based project persistence
- The test suite (`tests/`)
- Deployment configuration (`vercel.json`, `package.json`, `.env.local`)

### 2. Production Readiness Review

Bob performed a read-only production-readiness review targeting Vercel deployment. The review covered:

- React/Vite frontend build correctness
- Backend serverless function structure and Vercel runtime compatibility
- IBM watsonx.ai / Granite integration (IAM token exchange, caching, response parsing)
- Environment-variable and API-key security
- Story Memory architecture and normalization
- Continuity Guardian (deterministic + semantic layers)
- User/project isolation and `localStorage` scoping
- Build configuration (`vite build`, dependency split, tree-shaking)
- Vercel compatibility (`vercel.json`, function routing, SPA behavior)

**Bob's review found zero critical blockers. The application can be deployed to Vercel without code changes.** The full report was delivered as a structured HTML artifact and is referenced below as development evidence.

### 3. Security Review

Bob verified the following security properties of the existing code:

- All IBM watsonx.ai credentials (`WATSONX_API_KEY`, `WATSONX_PROJECT_ID`, `WATSONX_URL`) are accessed exclusively through server-side `process.env` inside the `api/` serverless functions and are never bundled into the frontend build.
- No `VITE_*`-prefixed environment variables are used anywhere in the project, confirming that no secrets are exposed through Vite's client-side env injection.
- No credentials are hardcoded in any source file.
- Bob identified two diagnostic `console.log` lines in `getIamToken()` (lines 128–129 of `api/analyze-script-watsonx.js`) that log the API key's presence and character length to server logs. While the key value itself is not logged, Bob flagged these as lines to remove before a production deployment as a log-hygiene best practice.

### 4. Deployment Planning

Bob identified the following specific deployment considerations:

- **Required environment variables** — `WATSONX_API_KEY`, `WATSONX_PROJECT_ID`, `WATSONX_URL`, `GRANITE_MODEL_ID`, and `ALLOWED_ORIGIN` must all be set in the Vercel project dashboard before deploying.
- **`ALLOWED_ORIGIN` configuration** — must be set to the exact deployed frontend URL (e.g. `https://your-app.vercel.app`) with no trailing slash, to enable the CORS allow-list in both backend files.
- **Vercel function timeout** — the default maximum execution time on the Hobby plan (10 s) may be insufficient for the IBM IAM token exchange + Granite inference round-trip. Bob recommended adding `"functions": { "api/analyze-script-watsonx.js": { "maxDuration": 30 } }` to `vercel.json` (requires Vercel Pro for the full 30 s; on Hobby, latency should be measured after first deploy).
- **In-memory rate limiter** — both backend files use a per-instance in-memory `Map` for rate limiting, which does not count across concurrent Vercel serverless instances. Bob noted this is acceptable for a demo/hackathon deployment and flagged it for replacement with a durable store (e.g. Vercel KV) for higher-traffic production use.

### 5. Testing / Validation

Bob recommended running a post-deployment smoke test with 2–3 real screenplay excerpts after deploying to Vercel, to validate that Granite output meets the strict JSON schema required by the council response format. This recommendation reflects the documented difference in structured-output reliability between smaller instruct models (such as Granite) and the larger model the application was originally built and tested against (Claude Sonnet). The frontend's normalization layer handles malformed output gracefully, but validating actual output quality before a live demo is important.

---

### Bob Development Evidence

The production-readiness report generated by IBM Bob during the review session is included as development evidence for this hackathon submission. The report covers all ten review areas listed above, classifies every finding by severity (Critical / Important / Optional), and includes a pre-deployment checklist. It was produced as a self-contained HTML artifact at the end of the review session. **Zero critical issues were identified.**
