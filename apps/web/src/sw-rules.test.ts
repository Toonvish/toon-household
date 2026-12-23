/** The service worker's rules (ADR 0011, ADR 0019): what is cached, what never is, and that the order holds. */
import { describe, expect, test } from "bun:test";
import { isPrecached, isShellNavigation, ruleFor, RUNTIME_RULES } from "../sw/rules.ts";

const at = (path: string) => ruleFor(`https://haushalt.test${path}`)?.handler;

describe("runtime rules", () => {
  test("every network-only rule precedes the first caching rule", () => {
    const handlers = RUNTIME_RULES.map((rule) => rule.handler);
    expect(handlers.lastIndexOf("network-only")).toBeLessThan(
      handlers.findIndex((handler) => handler !== "network-only"),
    );
  });

  test("auth, imports and everything with a persisted offline copy are never cached", () => {
    for (const path of [
      "/api/auth/me",
      "/api/households/h1/recipe/imports/d1",
      "/api/households/h1/recipe/shopping-lists/l1",
      "/api/households/h1/recipe/plan?week=2026-12-21",
      "/api/recipe/cards",
      "/api/households/h1/finance/transactions",
      "/api/households/h1/calendar/occurrences",
      "/api/households/h1/contracts/overview",
      "/api/households/h1/notes/entries",
      "/api/households/h1/pantry/items",
      // A share link ends at once: neither its state nor what it shows may come from a cache (ADR 0023).
      "/api/households/h1/recipe/recipes/r1/share",
      "/api/recipe/shared/token",
      "/api/notes/shared/token",
      // A path that also contains a cached word: the network-only rule comes first.
      "/api/households/h1/recipe/imports?from=/recipe/recipes",
    ]) {
      expect(`${path} ${at(path)}`).toBe(`${path} network-only`);
    }
  });

  test("recipes, tags and collections are network-first, uploads cache-first, the rest untouched", () => {
    for (const area of ["recipes", "tags", "collections"])
      expect(at(`/api/households/h1/recipe/${area}`)).toBe("network-first");
    expect(at("/api/households/h1/recipe/recipes/share")).toBe("network-first");
    expect(at("/uploads/a.jpg.thumb.webp?exp=1&sig=2")).toBe("cache-first");
    expect(at("/api/health")).toBeUndefined();
    expect(at("/api/households/h1")).toBeUndefined();
  });

  test("the shell answers client routes and never /api or /uploads", () => {
    expect(isShellNavigation("/recipe/recipes/1")).toBe(true);
    expect(isShellNavigation("/")).toBe(true);
    expect(isShellNavigation("/api/health")).toBe(false);
    expect(isShellNavigation("/uploads/a.pdf")).toBe(false);
  });

  test("the precache holds the shell, the fonts and the icons, but not the scanner's wasm or the worker itself", () => {
    for (const path of [
      "index.html",
      "assets/main-abc.js",
      "assets/main-abc.css",
      "fonts/a.woff2",
      "icons/icon-192.png",
      "manifest.webmanifest",
    ]) {
      expect(isPrecached(path)).toBe(true);
    }
    for (const path of ["assets/zxing_reader-abc.wasm", "sw.js", "assets/main.js.map"])
      expect(isPrecached(path)).toBe(false);
  });
});
