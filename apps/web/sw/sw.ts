/**
 * The service worker: precached app shell, SPA navigation fallback, and the runtime rules of `rules.ts` (ADR 0019;
 * it replaced the worker workbox generated). `build.ts` bundles it to `dist/sw.js` and fills in `PRECACHE`, so the
 * worker's bytes change exactly when a built file does, which is what makes the browser install the new version.
 *
 * `skipWaiting()` IS NEVER CALLED ON INSTALL, and that is the whole update story. A worker that activated on its own
 * would delete the old precache under a document still running the OLD, code-split bundle, and the next route the user
 * opens would ask for an `assets/<chunk>-<hash>.js` that no longer exists. So a new worker waits, and `src/lib/pwa.ts`
 * lets it through with `SKIP_WAITING`: at once when nothing is unsaved, otherwise when the user taps the UpdateBanner.
 *
 * `clients.claim()` on activation takes the page on the FIRST install, so offline works without a reload.
 */
import { type CacheBounds, isShellNavigation, ruleFor } from "./rules.ts";

declare const self: ServiceWorkerGlobalScope;
/** `[path, revision]` of every precached file, inlined by `build.ts`. */
declare const PRECACHE: ReadonlyArray<readonly [path: string, revision: string]>;

const PRECACHE_NAME = "toon-precache-v1";
const REVISION_PARAM = "__rev";
/** When an entry of a runtime cache was last used (unix ms), stamped on the stored response. */
const USED_AT = "x-toon-used-at";
const DAY_MS = 24 * 60 * 60 * 1000;
const INSTALL_CONCURRENCY = 6;

/** Old and new version share one cache: a file whose revision is unchanged is not downloaded again. */
const precacheKeys = new Map(
  PRECACHE.map(([path, revision]) => {
    const url = new URL(path, self.location.origin);
    url.searchParams.set(REVISION_PARAM, revision);
    return [path, url.href] as const;
  }),
);

/* ---------------------------------- precache --------------------------------- */

async function precache(): Promise<void> {
  const cache = await caches.open(PRECACHE_NAME);
  const queue = [...precacheKeys];
  const worker = async (): Promise<void> => {
    for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
      const [path, key] = next;
      if ((await cache.match(key)) !== undefined) continue;
      // Hashed assets may come from the HTTP cache; everything else is asked of the server again.
      const response = await fetch(path, {
        cache: path.startsWith("/assets/") ? "default" : "reload",
        credentials: "same-origin",
      });
      // One missing file fails the whole install: a half-filled shell would break offline without a trace.
      if (response.status !== 200 || response.redirected)
        throw new Error(`precache of ${path} failed: ${response.status}`);
      await cache.put(key, response);
    }
  };
  await Promise.all(Array.from({ length: INSTALL_CONCURRENCY }, worker));
}

/** Drops the files of older versions, and everything the workbox worker before ADR 0019 left behind. */
async function cleanUp(): Promise<void> {
  const cache = await caches.open(PRECACHE_NAME);
  const current = new Set(precacheKeys.values());
  for (const request of await cache.keys()) if (!current.has(request.url)) await cache.delete(request);
  for (const name of await caches.keys()) if (name.startsWith("workbox-precache")) await caches.delete(name);
  indexedDB.deleteDatabase("workbox-expiration");
}

/** The precached copy of `path`; the network when the browser evicted it. */
async function fromPrecache(path: string, request: Request): Promise<Response> {
  const key = precacheKeys.get(path);
  const cached = key === undefined ? undefined : await (await caches.open(PRECACHE_NAME)).match(key);
  return cached ?? fetch(request);
}

/* -------------------------------- runtime caches ------------------------------ */

/** An entry the workbox worker stored has no stamp: it counts as fresh, and as due for one. */
const usedAt = (response: Response): number => Number(response.headers.get(USED_AT) ?? Date.now() - 2 * DAY_MS);

async function store(bounds: CacheBounds, request: Request, response: Response): Promise<void> {
  const headers = new Headers(response.headers);
  headers.set(USED_AT, String(Date.now()));
  const body = await response.blob();
  const cache = await caches.open(bounds.cacheName);
  // `put` replaces the entry and moves it to the end of `keys()`, so the oldest-used entries come first.
  await cache.put(request, new Response(body, { status: response.status, statusText: response.statusText, headers }));
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - bounds.maxEntries))) await cache.delete(key);
}

/** A cached response within its age, or `undefined`; one that aged out is deleted. */
async function lookUp(bounds: CacheBounds, request: Request): Promise<Response | undefined> {
  const cache = await caches.open(bounds.cacheName);
  const cached = await cache.match(request);
  if (cached === undefined) return undefined;
  if (Date.now() - usedAt(cached) <= bounds.maxAgeSeconds * 1000) return cached;
  await cache.delete(request);
  return undefined;
}

/** A full disk must not fail a request whose answer is already there. */
const quietly = (work: Promise<unknown>): Promise<unknown> =>
  work.catch((error: unknown) => console.warn("[sw] runtime cache write failed:", error));

function cacheFirst(event: FetchEvent, bounds: CacheBounds): Promise<Response> {
  const { request } = event;
  return lookUp(bounds, request).then(async (cached) => {
    if (cached !== undefined) {
      // Re-stamped at most once a day: exact enough to keep what is in use, without a write per picture shown.
      if (Date.now() - usedAt(cached) > DAY_MS) event.waitUntil(quietly(store(bounds, request, cached.clone())));
      return cached;
    }
    const response = await fetch(request);
    if (response.status === 200) event.waitUntil(quietly(store(bounds, request, response.clone())));
    return response;
  });
}

/** The network's answer; the cached one when the network fails or takes longer than `timeoutMs`. */
async function networkFirst(event: FetchEvent, bounds: CacheBounds & { timeoutMs: number }): Promise<Response> {
  const { request } = event;
  const network = fetch(request).then((response) => {
    if (response.status === 200) event.waitUntil(quietly(store(bounds, request, response.clone())));
    return response;
  });
  // The fetch goes on after a timeout, so the next visit finds the fresh answer.
  event.waitUntil(network.catch(() => undefined));
  const slow = Symbol("slow");
  const first = await Promise.race([
    network.catch(() => slow),
    new Promise<typeof slow>((resolve) => setTimeout(() => resolve(slow), bounds.timeoutMs)),
  ]);
  if (first instanceof Response) return first;
  return (await lookUp(bounds, request)) ?? network;
}

/* ----------------------------------- events ----------------------------------- */

self.addEventListener("install", (event) => event.waitUntil(precache()));

self.addEventListener("activate", (event) => event.waitUntil(cleanUp().then(() => self.clients.claim())));

self.addEventListener("message", (event) => {
  if ((event.data as { type?: unknown } | null)?.type === "SKIP_WAITING") void self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Everything the worker does not answer goes the browser's normal way, so `network-only` is simply no answer.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (precacheKeys.has(url.pathname)) return event.respondWith(fromPrecache(url.pathname, request));
  if (request.mode === "navigate" && isShellNavigation(url.pathname)) {
    return event.respondWith(fromPrecache("/index.html", request));
  }
  const rule = ruleFor(url.href);
  if (rule?.handler === "network-first") event.respondWith(networkFirst(event, rule));
  else if (rule?.handler === "cache-first") event.respondWith(cacheFirst(event, rule));
});
