// FIRST import, on purpose (CLAUDE.md "A module owns its layout route and its static import graph stays shell-free"): a path
// from the manifest's static graph back into the registry would crash this file with a TDZ `ReferenceError`.
import { contractsModule } from "./index";
/** The contracts manifest (ADR 0022). What it shares with its siblings is in `apps/web/src/modules/module-contract.test.ts`. */
import { describe, expect, test } from "bun:test";
import type { LinkProps } from "@tanstack/react-router";
// Type-only: brings `router.tsx`'s `Register` augmentation into this program for the strict-tree check below.
import type { router } from "@/router";

describe("contractsModule", () => {
  test("identity and names", () => {
    expect(contractsModule.id).toBe("contracts");
    expect(contractsModule.basePath).toBe("/contracts");
    expect(contractsModule.catalogs.de[contractsModule.nameKey]).toBe("Verträge");
    expect(contractsModule.catalogs.en[contractsModule.nameKey]).toBe("Contracts");
  });

  test("sections, and only the first one matches exactly", () => {
    expect(
      contractsModule.sections.map((item) => [item.to, contractsModule.catalogs.de[item.labelKey], item.exact]),
    ).toEqual([
      ["/contracts", "Fristen", true],
      ["/contracts/list", "Verträge", false],
      ["/contracts/devices", "Geräte", false],
    ]);
  });

  test("the screens", () => {
    const paths = (contractsModule.route.children as unknown as ReadonlyArray<{ options: { path: string } }>).map(
      (route) => route.options.path,
    );
    expect(paths).toEqual([
      "/",
      "list",
      "list/new",
      "list/$contractId",
      "list/$contractId/edit",
      "devices",
      "devices/new",
      "devices/$deviceId",
      "devices/$deviceId/edit",
    ]);
  });
});

// The STRICT registered tree: a raw `<Link to>` is type-checked.
type AppRouter = typeof router;
const registered: AppRouter["routeTree"] | undefined = undefined;
const good: LinkProps["to"] = "/contracts/list/$contractId/edit";
// @ts-expect-error unknown route
const bad: LinkProps["to"] = "/contracts/does-not-exist";
void registered;
void good;
void bad;
