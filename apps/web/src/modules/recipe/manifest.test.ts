// FIRST import, on purpose (plan m2-recipe-module §1 decision 15): the manifest is evaluated
// before the registry (`@/modules`). If anything in its static import graph reached the
// registry or the shell, `modules/index.ts` would read `recipeModule` in its temporal dead
// zone and this file would die with a `ReferenceError` before a single test ran.
import { recipeModule } from "./index";
/**
 * The recipe manifest (SPEC §2, D6, D9; ADR 0020): its sections, its create actions, what it gives the core's
 * Heute screen, its route tree, its outbox registration and the strict
 * registered route tree for raw `<Link>`s.
 */
import { describe, expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import type { AnyRoute, LinkProps } from "@tanstack/react-router";
// Type-only: brings `router.tsx`'s `Register` augmentation into this program for the
// strict-tree check below; erased at runtime, so the import order above still holds.
import type { router } from "@/router";
import { dockItems, isTopScreen, sectionRoot } from "@/components/layout/nav-items";
import { SHOPPING_MUTATION_KEYS } from "./features/shopping/lib/offline";

/** Every full path of the module's route tree (router-core joins them the same way at init). */
function fullPaths(route: AnyRoute, prefix = ""): string[] {
  const own = (route.options as { path?: string }).path ?? "";
  const joined = `${prefix}/${own}`.replace(/\/+/g, "/").replace(/(.)\/$/, "$1");
  return [joined, ...childrenOf(route).flatMap((child) => fullPaths(child, joined))];
}

/** A route's children, widened (the concrete tuple type is not assignable to `AnyRoute[]`). */
function childrenOf(route: AnyRoute): readonly AnyRoute[] {
  return (route.children ?? []) as readonly AnyRoute[];
}

describe("recipeModule — identity", () => {
  test("id, base path and module name", () => {
    expect(recipeModule.id).toBe("recipe");
    expect(recipeModule.basePath).toBe("/recipe");
    expect(recipeModule.nameKey).toBe("common.nav.recipes");
  });

  test("the registry lists it (imported AFTER the manifest — no TDZ either way)", async () => {
    const { WEB_MODULES } = await import("@/modules");
    expect(WEB_MODULES).toContain(recipeModule);
    expect(WEB_MODULES.map((module) => module.id)).toEqual([
      "recipe",
      "finance",
      "calendar",
      "contracts",
      "notes",
      "pantry",
    ]);
  });
});

describe("recipeModule — navigation (ADR 0020)", () => {
  const to = recipeModule.sections.map((section): string => section.to);

  test("the sections: Rezepte · Wochenplan · Einkauf · Sammlungen · Tags, in that order (the order is copy)", () => {
    expect(to).toEqual(["/recipe", "/recipe/plan", "/recipe/shopping", "/recipe/collections", "/recipe/tags"]);
    expect(recipeModule.sections.map((section) => section.labelKey)).toEqual([
      "recipe.nav.library",
      "recipe.nav.plan",
      "common.nav.shopping",
      "common.nav.collections",
      "common.nav.tags",
    ]);
  });

  test("only the library matches exactly", () => {
    expect(recipeModule.sections.map((section) => section.exact)).toEqual([true, false, false, false, false]);
  });

  test("a section and an open shopping list are top screens; everything below carries a back arrow", () => {
    for (const path of to) {
      expect(sectionRoot(path, recipeModule)?.to as string).toBe(path);
      expect(isTopScreen(path, [recipeModule])).toBe(true);
    }
    expect(sectionRoot("/recipe/shopping/l1", recipeModule)?.to as string).toBe("/recipe/shopping");
    for (const path of [
      "/recipe/shopping/cards",
      "/recipe/shopping/history",
      "/recipe/recipes/r1",
      "/recipe/recipes/new",
      "/recipe/import",
      "/recipe/import/d1",
      "/recipe/collections/c1",
    ]) {
      expect(isTopScreen(path, [recipeModule])).toBe(false);
    }
  });

  test("Import and Neues Rezept are create actions, not sections, and Search is not a destination", () => {
    expect(
      recipeModule.createActions.map((action) => [action.to as string, "search" in action ? action.search : null]),
    ).toEqual([
      ["/recipe/import", { from: "link" }],
      ["/recipe/import", { from: "photo" }],
      ["/recipe/recipes/new", null],
    ]);
    expect(to).not.toContain("/recipe/import");
    expect([...to, ...recipeModule.createActions.map((action) => action.to as string)]).not.toContain("/recipe/search");
  });

  test("the import route keeps `?from`, which the create actions send, and drops the rest", () => {
    const route = childrenOf(recipeModule.route).find((child) => (child.options as { path?: string }).path === "import")
      ?.options as { validateSearch: (raw: Record<string, unknown>) => Record<string, unknown> };
    expect(route.validateSearch({ from: "photo", x: "drop" })).toEqual({ from: "photo" });
  });

  test("what the shell and Heute take from it: tone, quick add, two blocks, day items, a status line", () => {
    expect(recipeModule.tone).toBe("lime");
    expect(recipeModule.todayBlocks.map((block) => [block.id, block.size])).toEqual([
      ["dinner", "wide"],
      ["shopping", "row"],
    ]);
    for (const part of [recipeModule.quickAdd, recipeModule.dayItems, recipeModule.statusLine]) {
      expect(typeof part).toBe("function");
    }
  });

  test("the dock lists the module between Heute and Alle", () => {
    const items = dockItems({ pathname: "/recipe/plan", modules: [recipeModule], enabledModuleIds: ["recipe"] });
    expect(items.map((item): string => item.to)).toEqual(["/", "/recipe", "/modules"]);
  });
});

describe("recipeModule — route tree", () => {
  const paths = fullPaths(recipeModule.route);

  test("the layout sits at the base path", () => {
    expect(paths[0]).toBe("/recipe");
  });

  test("every section and the wallet have a route", () => {
    for (const path of [...recipeModule.sections.map((section): string => section.to), "/recipe/shopping/cards"]) {
      expect(paths).toContain(path);
    }
  });

  test("every R route, under /recipe (decision 6)", () => {
    expect([...paths].sort()).toEqual(
      [
        "/recipe",
        "/recipe",
        "/recipe/search",
        "/recipe/recipes/new",
        "/recipe/recipes/$recipeId",
        "/recipe/recipes/$recipeId/edit",
        "/recipe/import",
        "/recipe/import/$draftId",
        "/recipe/collections",
        "/recipe/collections/$collectionId",
        "/recipe/shopping",
        "/recipe/shopping/cards",
        "/recipe/shopping/history",
        "/recipe/shopping/$listId",
        "/recipe/tags",
        "/recipe/plan",
      ].sort(),
    );
  });

  test("/recipe and /recipe/search keep the same filter params (R gotcha)", () => {
    const children = childrenOf(recipeModule.route);
    const search = {
      q: "suppe",
      tags: "a,b",
      collectionId: "c1",
      maxMinutes: "30",
      difficulty: "einfach",
      sort: "title",
      x: "drop",
    };
    const byPath = (path: string) =>
      children.find((child) => (child.options as { path?: string }).path === path)?.options as {
        validateSearch: (raw: Record<string, unknown>) => Record<string, unknown>;
      };
    const { x: _dropped, ...kept } = search;
    expect(byPath("/").validateSearch(search)).toEqual(kept);
    expect(byPath("search").validateSearch(search)).toEqual(kept);
  });

  test("every screen is lazy (`lazyRouteComponent` carries `.preload`)", () => {
    const children = childrenOf(recipeModule.route);
    const screens = children.filter((child) => (child.options as { path?: string }).path !== "search");
    expect(screens).toHaveLength(14);
    for (const child of screens) {
      const component = (child.options as { component?: { preload?: unknown } }).component;
      expect(typeof component?.preload).toBe("function");
    }
  });
});

describe("recipeModule — offline outbox (SPEC D9)", () => {
  test("mutationDefaults registers a default for every shopping mutation key", () => {
    const client = new QueryClient();
    recipeModule.mutationDefaults(client);
    for (const key of Object.values(SHOPPING_MUTATION_KEYS)) {
      expect(typeof client.getMutationDefaults(key).mutationFn).toBe("function");
    }
  });

  test("every shopping mutation key lives in the declared namespace", () => {
    const namespace = recipeModule.persistMutationNamespaces[0] ?? [];
    expect(namespace).toEqual(["recipe", "shopping"]);
    for (const key of Object.values(SHOPPING_MUTATION_KEYS)) {
      expect(key.slice(1, 1 + namespace.length).join("/")).toBe(namespace.join("/"));
    }
  });
});

/*
 * The STRICT registered tree (plan §1 decision 10). This checks a raw `<Link to>` /
 * `useNavigate()` only — recipe screens use the string-typed `AppLink` / `useAppNavigate`,
 * whose targets the plan's `LINKS` grep checks instead.
 */
type AppRouter = typeof router;
const registered: AppRouter["routeTree"] | undefined = undefined;
const good: LinkProps["to"] = "/recipe/plan";
// @ts-expect-error unknown route
const bad: LinkProps["to"] = "/recipe/does-not-exist";
void registered;
void good;
void bad;
