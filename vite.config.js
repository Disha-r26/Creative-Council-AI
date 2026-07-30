import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

/**
 * DEV-ONLY API MIDDLEWARE
 * ---------------------------------------------------------------------
 * In production (Vercel), files under /api are deployed as serverless
 * functions automatically. Vite's own dev server has no idea those exist
 * — it only serves the frontend — which is why `npm run dev` alone gave
 * a 404 on /api/analyze-script-watsonx.
 *
 * This plugin runs your existing api/*.js handlers directly inside the
 * Vite dev server, so `npm run dev` now serves the frontend AND the API
 * on the same port, and both are same-origin (no CORS involved locally).
 * It does not change production behavior at all — Vercel ignores this
 * plugin entirely and uses its own real serverless runtime.
 *
 * Because frontend and API are now same-origin during `npm run dev`,
 * ALLOWED_ORIGIN doesn't even need to include localhost for this to work
 * — CORS only applies to cross-origin requests.
 */
function apiDevMiddleware(mode) {
  return {
    name: "api-dev-middleware",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith("/api/")) return next();

        const fnName = req.url.split("?")[0].replace("/api/", "");
        const modulePath = path.resolve(process.cwd(), "api", `${fnName}.js`);

        if (!fs.existsSync(modulePath)) {
          res.statusCode = 404;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: `No API route found for ${req.url}` }));
          return;
        }

        // Re-read .env.local fresh on EVERY request (not once at server
        // startup) so editing credentials takes effect immediately — no
        // dev-server restart needed. This was a real bug: the previous
        // version captured one env snapshot when `npm run dev` started and
        // kept re-applying that same stale snapshot on every request,
        // silently overwriting any updated values with the old ones.
        const freshEnv = loadEnv(mode, process.cwd(), "");
        Object.assign(process.env, freshEnv);

        // Re-import fresh only when the file has actually changed, so
        // edits to api/*.js are picked up without a server restart, while
        // still letting warm-instance state (like the watsonx IAM token
        // cache) persist across requests when nothing changed.
        const mtime = fs.statSync(modulePath).mtimeMs;
        let handlerModule;
        try {
          const moduleUrl = pathToFileURL(modulePath).href;
          handlerModule = await import(`${moduleUrl}?v=${mtime}`);
        } catch (err) {
          console.error(`Failed to load ${fnName}:`, err);
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Failed to load API route (see terminal)" }));
          return;
        }

        // Vercel's Node runtime auto-parses a JSON body onto req.body;
        // Vite's raw dev server does not, so do it here.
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

        // Minimal (req, res) shim matching Vercel's Node handler signature
        // exactly, so the real handler file runs completely unmodified.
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
          console.error(`Error in ${fnName}:`, err);
          if (!res.writableEnded) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Internal server error (dev middleware) — see terminal" }));
          }
        }
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  return {
    plugins: [react(), apiDevMiddleware(mode)],
    server: {
      port: 5173,
    },
  };
});
