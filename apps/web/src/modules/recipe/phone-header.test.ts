/**
 * Guard for "every recipe screen says where you are" (first the M3 review obligation of SPEC D6/§5, now ADR 0020): every
 * screen the recipe route tree lazy-loads must render the shell's `ScreenHeader` (the module's band with its tabs, or a
 * title and the way back), and never narrow it: the band is full width, so the header stands outside a screen's
 * `max-w-3xl`. There is no DOM in `bun test`, so this reads the sources; the screen list comes from `routes.tsx` itself,
 * so a new screen is covered without editing here.
 *
 * The one exemption is the recipe detail: its hero owns the top edge, and print.css relies on that layout. The hero's
 * back control leads to /recipe, which has the header.
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = import.meta.dir;
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

const EXEMPT: Record<string, string> = {
  "./features/recipes/RecipeDetailPage.tsx":
    "the hero owns the top edge; its back control leads to /recipe, which has the header; print.css relies on this layout",
};

const routeSource = read("routes.tsx");
const screens = [...routeSource.matchAll(/import\(\s*"(\.\/features\/[^"]+)"\s*\)/g)].map((m) => `${m[1]}.tsx`);

describe("recipe screen headers", () => {
  test("routes.tsx lazy-loads the screens this test expects", () => {
    expect(screens.length).toBeGreaterThanOrEqual(14);
    expect(screens).toContain("./features/recipes/RecipeListPage.tsx");
    expect(screens).toContain("./features/shopping/ShoppingListDetailPage.tsx");
  });

  for (const screen of screens) {
    if (screen in EXEMPT) continue;
    test(`${screen} renders <ScreenHeader>, full width`, () => {
      const source = read(screen);
      expect(source).toMatch(/<ScreenHeader[\s/>]/);
      expect(source).not.toMatch(/max-w-3xl[^>]*>\s*<ScreenHeader/);
    });
  }

  test("the exempt detail still has the header while it has no hero (loading, error)", () => {
    expect(read("./features/recipes/RecipeDetailPage.tsx")).toMatch(/<ScreenHeader[\s/>]/);
  });

  test("the page behind a share link: the same hero, the header while it has none", () => {
    expect(read("shared-routes.tsx")).toContain('import("./features/recipes/SharedRecipePage")');
    const source = read("./features/recipes/SharedRecipePage.tsx");
    expect(source).toMatch(/<ScreenHeader[\s/>]/);
    expect(source).toMatch(/<RecipeHero\s+standalone/);
  });

  test("the exemption list is exactly the recipe detail, and its file exists", () => {
    expect(Object.keys(EXEMPT)).toEqual(["./features/recipes/RecipeDetailPage.tsx"]);
    for (const [file, reason] of Object.entries(EXEMPT)) {
      expect(existsSync(join(dir, file))).toBe(true);
      expect(screens).toContain(file);
      expect(reason.length).toBeGreaterThan(0);
    }
  });
});
