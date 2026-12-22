/**
 * The web dev server (ADR 0019): `Bun.serve` with hot module reloading on :5173. No service worker runs here, so check
 * offline behaviour on the built app.
 *
 *  - `/api` and `/uploads` are forwarded to the API, so the app can also run same-origin in dev (`PUBLIC_API_URL=""` in
 *    `.env`). With `PUBLIC_API_URL=http://localhost:3001` the browser talks to the API directly.
 *  - It listens on every interface, for a phone on the same network.
 *  - `bunfig.toml` beside this file names the bundler plugins and inlines `PUBLIC_*`.
 */
import { join } from "node:path";
import { loadRootEnv, PUBLIC_DIR, WEB_DIR } from "./bundler.ts";
import { PWA_MANIFEST } from "./pwa-manifest.ts";

const env = loadRootEnv();
const api = env.PUBLIC_API_URL || `http://localhost:${env.API_PORT || "3001"}`;
// Read by the bundler (`env = "PUBLIC_*"`): a variable that is not set would stay a `process.env` read in the browser.
process.env.PUBLIC_API_URL = env.PUBLIC_API_URL ?? "http://localhost:3001";

// Bun bundles every link of an HTML entry, and the ones into `public/` are not modules: they are left out in dev.
const html = await Bun.file(join(WEB_DIR, "index.html")).text();
const page = join(WEB_DIR, ".dev/index.html");
await Bun.write(page, html.replace(/^\s*<link [^>]*>\n/gm, "").replace('src="/src/main.tsx"', 'src="../src/main.tsx"'));
const index = ((await import(page)) as { default: Bun.HTMLBundle }).default;

async function forward(request: Request): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  try {
    return await fetch(api + pathname + search, {
      method: request.method,
      headers: request.headers,
      body: request.body,
      redirect: "manual",
      decompress: false,
    });
  } catch {
    return new Response(`The API at ${api} does not answer.`, { status: 502 });
  }
}

const publicFile = (request: Request) => {
  const file = Bun.file(join(PUBLIC_DIR, new URL(request.url).pathname));
  return file.exists().then((exists) => (exists ? new Response(file) : new Response("Not found", { status: 404 })));
};

const server = Bun.serve({
  port: 5173,
  hostname: "0.0.0.0",
  development: { hmr: true },
  routes: {
    "/api/*": forward,
    "/uploads/*": forward,
    "/fonts/*": publicFile,
    "/icons/*": publicFile,
    "/favicon.svg": publicFile,
    "/manifest.webmanifest": () => Response.json(PWA_MANIFEST),
    "/*": index,
  },
});
console.log(`[web] http://localhost:${server.port} (API: ${api})`);
