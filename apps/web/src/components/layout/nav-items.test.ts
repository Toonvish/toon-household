/**
 * The shell's navigation rules (SPEC D6, §5, ADR 0020). Pure functions fed FAKE module slices, so the rules are pinned
 * without a real module or a DOM; the last block runs them over the build's own manifests.
 */
import { describe, expect, test } from "bun:test";
import { createRootRoute } from "@tanstack/react-router";
import { BookOpen, CalendarDays, Receipt } from "lucide-react";
import type { WebModule } from "@/modules/types";
import {
  ALL_NAV_ITEM,
  HOME_NAV_ITEM,
  MAX_DOCK_MODULES,
  activeModule,
  dockItems,
  isTopScreen,
  sectionRoot,
  type NavItem,
} from "./nav-items";

/** A stand-in for a module's layout route (`WebModule.route`); these rules never read it. */
const fakeRoute = createRootRoute();

/** The id is cast: the rules only compare it with the enabled ids, and "more than three" needs ids no build has. */
function fakeModule(id: string, sections: NavItem[] = []): WebModule {
  return {
    id,
    nameKey: "home.title",
    icon: Receipt,
    basePath: `/${id}`,
    route: fakeRoute,
    tone: "lime",
    sections,
    createActions: [],
    todayBlocks: [],
    statusLine: () => null,
    persistQueryAllowList: [],
    catalogs: { de: {}, en: {} },
  } as unknown as WebModule;
}

const recipeSections: NavItem[] = [
  { to: "/recipe", labelKey: "home.title", icon: BookOpen, exact: true },
  { to: "/recipe/plan", labelKey: "home.title", icon: CalendarDays, exact: false },
  {
    to: "/recipe/shopping",
    labelKey: "home.title",
    icon: Receipt,
    exact: false,
    includes: (pathname) => pathname === "/recipe/shopping/list-1",
  },
];
const modules = [
  fakeModule("recipe", recipeSections),
  fakeModule("finance"),
  fakeModule("calendar"),
  fakeModule("garden"),
  fakeModule("pantry"),
];
const all = modules.map((module) => module.id);

const dock = (pathname: string, enabledModuleIds: readonly string[]) =>
  dockItems({ pathname, modules, enabledModuleIds });
const active = (pathname: string, enabledModuleIds: readonly string[] = all) =>
  dock(pathname, enabledModuleIds)
    .filter((item) => item.isActive)
    .map((item): string => item.to);

describe("dockItems", () => {
  test("Heute first, Alle last, whatever is enabled", () => {
    expect(dock("/", []).map((item) => item.to)).toEqual(["/", "/modules"]);
    expect(HOME_NAV_ITEM).toMatchObject({ to: "/", labelKey: "home.nav.label", exact: true });
    expect(ALL_NAV_ITEM).toMatchObject({ to: "/modules", labelKey: "common.nav.all" });
  });

  test("the enabled modules only, in registry order, unknown ids ignored", () => {
    expect(dock("/", ["finance", "recipe", "unknown"]).map((item) => item.to)).toEqual([
      "/",
      "/recipe",
      "/finance",
      "/modules",
    ]);
  });

  test("never more than three modules: the others are Alle's", () => {
    expect(MAX_DOCK_MODULES).toBe(3);
    expect(dock("/", all).map((item) => item.to)).toEqual(["/", "/recipe", "/finance", "/calendar", "/modules"]);
  });

  test("the items are the same on every screen", () => {
    const items = (pathname: string) => dock(pathname, all).map((item) => item.to);
    for (const pathname of ["/recipe", "/recipe/plan", "/garden", "/settings", "/households/x"]) {
      expect(items(pathname)).toEqual(items("/"));
    }
  });

  test("a module's item carries its name, icon and tone; the core's are sun", () => {
    const [home, recipe] = dock("/", ["recipe"]);
    expect(home?.tone).toBe("sun");
    expect(recipe).toMatchObject({ labelKey: "home.title", icon: Receipt, tone: "lime" });
  });

  test("exactly one item is active, everywhere", () => {
    expect(active("/")).toEqual(["/"]);
    expect(active("/recipe")).toEqual(["/recipe"]);
    expect(active("/recipe/recipes/abc/edit")).toEqual(["/recipe"]);
    expect(active("/modules")).toEqual(["/modules"]);
    expect(active("/settings")).toEqual(["/modules"]);
    expect(active("/households/abc")).toEqual(["/modules"]);
  });

  test("a module without a place in the dock lights up Alle", () => {
    expect(active("/garden")).toEqual(["/modules"]);
    expect(active("/garden", ["garden"])).toEqual(["/garden"]);
  });
});

describe("activeModule", () => {
  test("the URL prefix decides, at a segment boundary", () => {
    expect(activeModule("/recipe/x", modules)?.id).toBe("recipe");
    expect(activeModule("/recipes", modules)).toBeUndefined();
    expect(activeModule("/", modules)).toBeUndefined();
  });
});

describe("sectionRoot and isTopScreen", () => {
  const recipe = modules[0]!;

  test("a section's own path is its root, a path below it is not", () => {
    expect(sectionRoot("/recipe", recipe)?.to).toBe("/recipe");
    expect(sectionRoot("/recipe/plan", recipe)?.to).toBe("/recipe/plan");
    expect(sectionRoot("/recipe/recipes/abc", recipe)).toBeUndefined();
  });

  test("a sub-screen a section includes still counts as the section", () => {
    expect(sectionRoot("/recipe/shopping/list-1", recipe)?.to).toBe("/recipe/shopping");
    expect(sectionRoot("/recipe/shopping/cards", recipe)).toBeUndefined();
  });

  test("top screens: Heute, Alle and what is behind it, the section roots", () => {
    for (const pathname of ["/", "/modules", "/settings", "/households", "/recipe", "/recipe/plan"]) {
      expect(isTopScreen(pathname, modules), pathname).toBe(true);
    }
    for (const pathname of ["/households/abc", "/recipe/recipes/new", "/recipe/shopping/cards"]) {
      expect(isTopScreen(pathname, modules), pathname).toBe(false);
    }
  });
});

describe("the build's modules", () => {
  const setup = async () => {
    const { WEB_MODULES } = await import("@/modules");
    const { setLocaleForTest, translate } = await import("@/lib/i18n/store");
    setLocaleForTest("de");
    return { modules: WEB_MODULES as readonly WebModule[], translate };
  };

  test("the dock with all three: Heute · Rezepte · Finanzen · Kalender · Alle", async () => {
    const build = await setup();
    const items = dockItems({
      pathname: "/",
      modules: build.modules,
      enabledModuleIds: build.modules.map((module) => module.id),
    });
    expect(items.map((item) => [item.to, build.translate(item.labelKey), item.tone])).toEqual([
      ["/", "Heute", "sun"],
      ["/recipe", "Rezepte", "lime"],
      ["/finance", "Finanzen", "periwinkle"],
      ["/calendar", "Kalender", "apricot"],
      ["/modules", "Alle", "sun"],
    ]);
  });

  test("every module: its own tone, home first, sections and create actions below its base path", async () => {
    const build = await setup();
    expect(new Set(build.modules.map((module) => module.tone)).size).toBe(build.modules.length);
    for (const module of build.modules) {
      expect(module.sections[0]?.to, module.id).toBe(module.basePath);
      expect(new Set(module.sections.map((section) => section.to)).size).toBe(module.sections.length);
      expect(module.createActions.length, module.id).toBeLessThanOrEqual(4);
      for (const { to } of [...module.sections, ...module.createActions]) {
        expect(to === module.basePath || to.startsWith(`${module.basePath}/`), to).toBe(true);
      }
    }
  });

  test("the open shopping list is Einkauf itself; the wallet and the history are screens below it", async () => {
    const build = await setup();
    const top = (pathname: string) => isTopScreen(pathname, build.modules);
    expect(top("/recipe/shopping/0b9d1f8e-1f0c-4a35-9f59-0c4f2f3f2c11")).toBe(true);
    expect(top("/recipe/shopping/cards")).toBe(false);
    expect(top("/recipe/shopping/history")).toBe(false);
    expect(top("/finance/new")).toBe(false);
    expect(top("/calendar/new")).toBe(false);
  });
});
