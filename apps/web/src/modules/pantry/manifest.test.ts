// FIRST import, on purpose (CLAUDE.md "A module owns its layout route and its static import graph stays shell-free"): a path
// from the manifest's static graph back into the registry would crash this file with a TDZ `ReferenceError`.
import { pantryModule } from "./index";
/** The pantry manifest (ADR 0022). What it shares with its siblings is in `apps/web/src/modules/module-contract.test.ts`. */
import { describe, expect, test } from "bun:test";
import type { LinkProps } from "@tanstack/react-router";
// Type-only: brings `router.tsx`'s `Register` augmentation into this program for the strict-tree check below.
import type { router } from "@/router";

describe("pantryModule", () => {
  test("identity and names", () => {
    expect(pantryModule.id).toBe("pantry");
    expect(pantryModule.basePath).toBe("/pantry");
    expect(pantryModule.catalogs.de[pantryModule.nameKey]).toBe("Vorrat");
    expect(pantryModule.catalogs.en[pantryModule.nameKey]).toBe("Pantry");
  });

  test("sections, and only the first one matches exactly", () => {
    expect(pantryModule.sections.map((item) => [item.to, pantryModule.catalogs.de[item.labelKey], item.exact])).toEqual(
      [
        ["/pantry", "Vorrat", true],
        ["/pantry/expiring", "Läuft ab", false],
        ["/pantry/restock", "Nachkaufen", false],
      ],
    );
  });

  test("the screens", () => {
    const paths = (pantryModule.route.children as unknown as ReadonlyArray<{ options: { path: string } }>).map(
      (route) => route.options.path,
    );
    expect(paths).toEqual(["/", "expiring", "restock", "new", "items/$itemId"]);
  });

  test("a new entry keeps its place from the address and drops the rest", () => {
    const route = (pantryModule.route.children as unknown as ReadonlyArray<{ options: Record<string, unknown> }>).find(
      ({ options }) => options.path === "new",
    );
    const validate = route?.options.validateSearch as (search: Record<string, unknown>) => unknown;
    expect(validate({ place: "cellar", x: "1" })).toEqual({ place: "cellar" });
  });
});

// The STRICT registered tree: a raw `<Link to>` is type-checked.
type AppRouter = typeof router;
const registered: AppRouter["routeTree"] | undefined = undefined;
const good: LinkProps["to"] = "/pantry/items/$itemId";
// @ts-expect-error unknown route
const bad: LinkProps["to"] = "/pantry/does-not-exist";
void registered;
void good;
void bad;
