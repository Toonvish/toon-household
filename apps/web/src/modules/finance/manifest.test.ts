// FIRST import, on purpose (H/CLAUDE.md "A module owns its layout route and its static import
// graph stays shell-free"): the manifest is evaluated before the registry (`@/modules`). If
// anything in its static import graph reached the registry or the shell, `modules/index.ts`
// would read `financeModule` in its temporal dead zone and this file would die with a
// `ReferenceError` before a single test ran.
import { financeModule } from "./index";
/**
 * The finance manifest (SPEC §2, D3, D6, D9; F/CLAUDE.md "Navigation"; docs/plans/
 * m3-finance-module.md §1 decisions 4, 7, 12, 13; ADR 0020): its sections, its create actions, its route
 * tree behind the participant gate, its outbox registration, the core hooks (settings section,
 * enable dialog) and the strict registered route tree for raw `<Link>`s.
 */
import { describe, expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import type { AnyRoute, LinkProps } from "@tanstack/react-router";
// Type-only: brings `router.tsx`'s `Register` augmentation into this program for the
// strict-tree check below; erased at runtime, so the import order above still holds.
import type { router } from "@/router";
import { dockItems, isTopScreen, sectionRoot } from "@/components/layout/nav-items";
import { EnableFinanceDialog } from "./features/participants/EnableFinanceDialog";
import { ParticipantsSection } from "./features/participants/ParticipantsSection";
import { TX_MUTATION_KEYS } from "./features/transactions/lib/offline";
import { TX_FILTER_PARAMS } from "./routes";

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

describe("financeModule — identity", () => {
  test("id, base path and module name", () => {
    expect(financeModule.id).toBe("finance");
    expect(financeModule.basePath).toBe("/finance");
    expect(financeModule.nameKey).toBe("finance.module.name");
    expect(financeModule.catalogs.de["finance.module.name"]).toBe("Finanzen");
  });

  test("the registry lists it after recipe (imported AFTER the manifest — no TDZ either way)", async () => {
    const { WEB_MODULES } = await import("@/modules");
    expect(WEB_MODULES).toContain(financeModule);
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

describe("financeModule — navigation (ADR 0020)", () => {
  const to = financeModule.sections.map((section): string => section.to);

  test("the sections: Übersicht · Buchungen · Fixkosten · Kategorien, in that order (the order is copy)", () => {
    expect(to).toEqual(["/finance", "/finance/transactions", "/finance/plan", "/finance/categories"]);
    expect(financeModule.sections.map((section) => section.labelKey)).toEqual([
      "finance.nav.overview",
      "finance.nav.transactions",
      "finance.nav.plan",
      "finance.nav.categories",
    ]);
  });

  test("only the overview matches exactly (F: only `/` is exact)", () => {
    expect(financeModule.sections.map((section) => section.exact)).toEqual([true, false, false, false]);
  });

  test("a section screen is a top screen; Erfassen, a booking and its edit form are not (they carry a back arrow)", () => {
    for (const path of to) {
      expect(sectionRoot(path, financeModule)?.to as string).toBe(path);
      expect(isTopScreen(path, [financeModule])).toBe(true);
    }
    for (const path of ["/finance/new", "/finance/transactions/t1", "/finance/transactions/t1/edit"]) {
      expect(isTopScreen(path, [financeModule])).toBe(false);
    }
  });

  test("Erfassen and Ausgleich are create actions; F's Haushalt item is not the module's (the core's Gruppen)", () => {
    expect(financeModule.createActions.map((action) => action.to as string)).toEqual(["/finance/new", "/finance"]);
    expect(financeModule.createActions[1]?.search).toEqual({ settle: "1" });
    const all = [...to, ...financeModule.createActions.map((action) => action.to as string)];
    expect(all).not.toContain("/finance/household");
    expect(all.every((path) => path === "/finance" || path.startsWith("/finance/"))).toBe(true);
  });

  test("the overview's route keeps `?settle=1`, the create action's way to open the settle dialog", () => {
    const gate = childrenOf(financeModule.route)[0] as AnyRoute;
    const overview = childrenOf(gate).find((child) => (child.options as { path?: string }).path === "/");
    const validate = (overview?.options as { validateSearch: (raw: Record<string, unknown>) => unknown })
      .validateSearch;
    expect(validate({ settle: "1", x: "drop" })).toEqual({ settle: "1" });
  });

  test("the dock lists the module between Heute and Alle", async () => {
    const { WEB_MODULES } = await import("@/modules");
    const items = dockItems({ pathname: "/", modules: WEB_MODULES, enabledModuleIds: ["recipe", "finance"] });
    expect(items.map((item): string => item.to)).toEqual(["/", "/recipe", "/finance", "/modules"]);
  });
});

describe("financeModule — route tree (decision 13)", () => {
  const paths = fullPaths(financeModule.route);

  test("the layout sits at the base path", () => {
    expect(paths[0]).toBe("/finance");
  });

  test("every F screen, under /finance, behind the pathless gate", () => {
    expect([...paths].sort()).toEqual(
      [
        "/finance", // layout
        "/finance", // participant gate (pathless)
        "/finance", // Übersicht
        "/finance/transactions",
        "/finance/transactions/$transactionId",
        "/finance/transactions/$transactionId/edit",
        "/finance/new",
        "/finance/plan",
        "/finance/categories",
      ].sort(),
    );
  });

  test("every section and create destination has a route", () => {
    for (const path of [
      "/finance/plan",
      "/finance/categories",
      "/finance/new",
      "/finance/transactions/$transactionId/edit",
    ]) {
      expect(paths).toContain(path);
    }
  });

  test("the layout's only child is the participant gate; every screen is its child", () => {
    const [gate, ...rest] = childrenOf(financeModule.route);
    expect(rest).toHaveLength(0);
    expect((gate?.options as { id?: string }).id).toBe("participant-gate");
    expect((gate?.options as { path?: string }).path).toBeUndefined();
    expect(childrenOf(gate as AnyRoute)).toHaveLength(7);
  });

  test("the gate and every screen are lazy (`lazyRouteComponent` carries `.preload`)", () => {
    const gate = childrenOf(financeModule.route)[0] as AnyRoute;
    for (const route of [gate, ...childrenOf(gate)]) {
      const component = (route.options as { component?: { preload?: unknown } }).component;
      expect(typeof component?.preload).toBe("function");
    }
  });

  test("/finance/transactions keeps exactly the TX_FILTER_PARAMS (F router.tsx)", () => {
    const gate = childrenOf(financeModule.route)[0] as AnyRoute;
    const list = childrenOf(gate).find((child) => (child.options as { path?: string }).path === "transactions");
    const validate = (list?.options as { validateSearch: (raw: Record<string, unknown>) => Record<string, unknown> })
      .validateSearch;
    const search = {
      from: "2026-01-01",
      to: "2026-01-31",
      kind: "MINE_SPLIT",
      categoryId: "c1",
      tagIds: "t1,t2",
      origin: "manual",
      q: "rewe",
      sort: "-amount",
      x: "drop",
      empty: "",
    };
    const { x: _dropped, empty: _empty, ...kept } = search;
    expect(validate(search)).toEqual(kept);
    expect([...TX_FILTER_PARAMS]).toEqual(["from", "to", "kind", "categoryId", "tagIds", "origin", "q", "sort"]);
  });
});

describe("financeModule — offline outbox (SPEC D9, decision 12)", () => {
  test("mutationDefaults registers a default for each of the three TX_MUTATION_KEYS", () => {
    const client = new QueryClient();
    financeModule.mutationDefaults(client);
    const keys = Object.values(TX_MUTATION_KEYS);
    expect(keys).toHaveLength(3);
    for (const key of keys) {
      expect(typeof client.getMutationDefaults(key).mutationFn).toBe("function");
    }
  });

  test("every transaction mutation key lives in the declared namespace", () => {
    const namespace = financeModule.persistMutationNamespaces[0] ?? [];
    expect(financeModule.persistMutationNamespaces).toHaveLength(1);
    expect(namespace).toEqual(["finance", "tx"]);
    for (const key of Object.values(TX_MUTATION_KEYS)) {
      expect(key.slice(1, 1 + namespace.length).join("/")).toBe(namespace.join("/"));
    }
  });
});

describe("financeModule — core hooks (decisions 4 and 7)", () => {
  test("/settings renders the participants section", () => {
    expect(financeModule.settingsSections).toEqual([ParticipantsSection]);
  });

  test("'Aktivieren' opens the module's enable dialog (two participants, D3)", () => {
    expect(financeModule.enableDialog).toBe(EnableFinanceDialog);
  });
});

/*
 * The STRICT registered tree. This checks a raw `<Link to>` / `useNavigate()` only — finance
 * screens use the string-typed `AppLink` / `useAppNavigate`, whose targets the plan's
 * `LINKS_FIN` grep checks instead.
 */
type AppRouter = typeof router;
const registered: AppRouter["routeTree"] | undefined = undefined;
const good: LinkProps["to"] = "/finance/plan";
const goodEdit: LinkProps["to"] = "/finance/transactions/$transactionId/edit";
// @ts-expect-error unknown route
const bad: LinkProps["to"] = "/finance/does-not-exist";
// @ts-expect-error F's unprefixed path (Table G) is not a route here
const unprefixed: LinkProps["to"] = "/transactions";
void registered;
void good;
void goodEdit;
void bad;
void unprefixed;
