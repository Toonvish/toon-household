/**
 * The service worker's runtime caching rules for READ-ONLY offline use (ADR 0011, ADR 0019). Pure data, so
 * `apps/web/src/sw-rules.test.ts` can pin the order; `sw.ts` applies them.
 *
 * The TanStack Query cache persisted in IndexedDB (src/lib/persist.ts) is what actually makes a screen render offline;
 * these rules only cover what the query cache cannot hold — the hero-image bytes — plus a network-first fallback for
 * recipe GETs so a flaky connection degrades instead of failing.
 *
 * THE FIRST MATCH WINS, so every `network-only` rule precedes the one `network-first` rule. Four rules must not be
 * relaxed, each for a specific reason:
 *
 *  1. `/api/auth/*` IS NEVER CACHED. A cached `/api/auth/me` would let a signed-out or revoked session keep looking
 *     valid, and on a shared phone it is exactly the response that must never be answered from disk.
 *  2. IMPORT ENDPOINTS ARE NEVER CACHED. They are uploads and OCR results, i.e. mutations and mid-edit state; a
 *     replayed one is a data-correctness bug.
 *  3. EVERY cached entry is bounded (`maxEntries`, `maxAgeSeconds`), and only a `200` is stored, so a 401 or a 403 is
 *     never kept as if it were content.
 *  4. SHOPPING LISTS, THE PLANNER, SAVED CARDS, THE LEDGER AND THE CALENDAR ARE NEVER CACHED HERE. Their offline copy is
 *     the persisted TanStack cache, the same store the queued offline edits live in. A `network-first` hit would hand
 *     TanStack a stale body that looks like a fresh success, and `onSuccess` would write it over the optimistic state:
 *     un-ticking items the user just checked off, or making the booking just recorded disappear (F gotcha 11).
 *
 * `/uploads/…` URLs carry `?exp&sig` (apps/api/src/lib/uploadUrls.ts). The expiry is rounded to a day boundary, so the
 * URL is stable long enough for the full URL to be the cache key.
 */

/** Bounds of a runtime cache; `maxAgeSeconds` counts from the entry's last use, at a day's precision. */
export interface CacheBounds {
  cacheName: string;
  maxEntries: number;
  maxAgeSeconds: number;
}

export type RuntimeRule = { pattern: RegExp } & (
  | { handler: "network-only" }
  | ({ handler: "network-first"; timeoutMs: number } & CacheBounds)
  | ({ handler: "cache-first" } & CacheBounds)
);

const DAY_SECONDS = 24 * 60 * 60;

export const RUNTIME_RULES: readonly RuntimeRule[] = [
  { pattern: /\/api\/auth\//, handler: "network-only" },
  { pattern: /\/api\/households\/[^/]+\/recipe\/imports/, handler: "network-only" },
  { pattern: /\/api\/households\/[^/]+\/recipe\/shopping-lists/, handler: "network-only" },
  { pattern: /\/api\/households\/[^/]+\/recipe\/plan/, handler: "network-only" },
  { pattern: /\/api\/recipe\/cards/, handler: "network-only" },
  { pattern: /\/api\/households\/[^/]+\/finance\//, handler: "network-only" },
  { pattern: /\/api\/households\/[^/]+\/(calendar|contracts|notes|pantry)\//, handler: "network-only" },
  // Share links (ADR 0023): whether something is shared, and what a link shows, end the moment somebody ends the link.
  { pattern: /\/api\/households\/[^/]+\/recipe\/recipes\/[^/]+\/share$/, handler: "network-only" },
  { pattern: /\/api\/(recipe|notes)\/shared\//, handler: "network-only" },
  {
    // Fresh when there is a connection, cached when the wifi in the kitchen gives up. The short timeout is what makes
    // that feel fast rather than like a hang.
    pattern: /\/api\/households\/[^/]+\/recipe\/(recipes|tags|collections)/,
    handler: "network-first",
    timeoutMs: 4_000,
    cacheName: "toon-api-recipes",
    maxEntries: 200,
    maxAgeSeconds: 7 * DAY_SECONDS,
  },
  {
    // The bytes never change under a given signed URL, so cache-first is both correct and the difference between a
    // usable and an empty offline list.
    pattern: /\/uploads\//,
    handler: "cache-first",
    cacheName: "toon-uploads",
    maxEntries: 120,
    maxAgeSeconds: 30 * DAY_SECONDS,
  },
];

/** The rule for a same-origin GET, or `undefined` when the worker leaves the request to the browser. */
export function ruleFor(url: string): RuntimeRule | undefined {
  return RUNTIME_RULES.find((rule) => rule.pattern.test(url));
}

/**
 * True for a navigation the precached app shell answers. NEVER for API calls or uploads: a stale worker must not answer
 * an API call or hide an upload.
 */
export function isShellNavigation(pathname: string): boolean {
  return !/^\/(api|uploads)\//.test(pathname);
}

/**
 * Whether a built file belongs in the app shell's precache.
 *
 * `wasm` IS DELIBERATELY ABSENT. The only wasm in the bundle is zxing-wasm's barcode reader (~1.1 MB), used exclusively
 * by the card scanner, a once-per-card action performed at home with a connection. Drawing a saved card is pure JS
 * (packages/shared/src/barcode.ts), so the till path stays offline-proof either way.
 *
 * `woff2` IS PRESENT for the opposite reason: ~55 KB in all, needed by EVERY screen and needed OFFLINE, because an
 * unavailable webfont reflows the shopping list at the till.
 */
export function isPrecached(path: string): boolean {
  return path !== "sw.js" && /\.(js|css|html|svg|png|ico|webmanifest|woff2)$/.test(path);
}
