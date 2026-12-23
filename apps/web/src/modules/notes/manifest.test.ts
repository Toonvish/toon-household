// FIRST import, on purpose (CLAUDE.md "A module owns its layout route and its static import graph stays shell-free"): a path
// from the manifest's static graph back into the registry would crash this file with a TDZ `ReferenceError`.
import { notesModule } from "./index";
/** The notes manifest (ADR 0022). What it shares with its siblings is in `apps/web/src/modules/module-contract.test.ts`. */
import { describe, expect, test } from "bun:test";
import type { LinkProps } from "@tanstack/react-router";
// Type-only: brings `router.tsx`'s `Register` augmentation into this program for the strict-tree check below.
import type { router } from "@/router";

describe("notesModule", () => {
  test("identity and names", () => {
    expect(notesModule.id).toBe("notes");
    expect(notesModule.basePath).toBe("/notes");
    expect(notesModule.catalogs.de[notesModule.nameKey]).toBe("Notizen");
    expect(notesModule.catalogs.en[notesModule.nameKey]).toBe("Notes");
  });

  test("sections, and only the first one matches exactly", () => {
    expect(notesModule.sections.map((item) => [item.to, notesModule.catalogs.de[item.labelKey], item.exact])).toEqual([
      ["/notes", "Alle", true],
      ["/notes/lists", "Listen", false],
      ["/notes/archive", "Archiv", false],
    ]);
  });

  test("the screens", () => {
    const paths = (notesModule.route.children as unknown as ReadonlyArray<{ options: { path: string } }>).map(
      (route) => route.options.path,
    );
    expect(paths).toEqual(["/", "lists", "archive", "new", "$noteId", "$noteId/edit"]);
  });

  test("a new entry keeps its kind from the address and drops the rest", () => {
    const route = (notesModule.route.children as unknown as ReadonlyArray<{ options: Record<string, unknown> }>).find(
      ({ options }) => options.path === "new",
    );
    const validate = route?.options.validateSearch as (search: Record<string, unknown>) => unknown;
    expect(validate({ kind: "list", x: "1" })).toEqual({ kind: "list" });
  });
});

// The STRICT registered tree: a raw `<Link to>` is type-checked.
type AppRouter = typeof router;
const registered: AppRouter["routeTree"] | undefined = undefined;
const good: LinkProps["to"] = "/notes/$noteId/edit";
// @ts-expect-error unknown route
const bad: LinkProps["to"] = "/notes/does-not-exist";
void registered;
void good;
void bad;
