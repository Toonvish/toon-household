/**
 * Guard for the print stylesheet (plan m4-design-pass decision 14, M4-T09): the phone detail keeps
 * its Ingredients and Method panels in the DOM under the `hidden` attribute, and print.css must
 * reveal both. The shell's `[hidden]{display:none!important}` lives in `@layer base`, and for
 * `!important` declarations an unlayered rule LOSES to a layered one, so the override has to sit in
 * `@layer base` itself. Printing a recipe to PDF from a 390 px window is the real check (this test
 * only keeps the one-line cause from coming back); there is no DOM in `bun test`.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(join(import.meta.dir, "print.css"), "utf8");
const index = readFileSync(join(import.meta.dir, "../../../../styles/index.css"), "utf8");

describe("print.css [hidden] override", () => {
  test("the shell's [hidden] reset is layered and important", () => {
    expect(index).toMatch(/@layer base \{[\s\S]*\[hidden\] \{\s*display: none !important;/);
  });

  test("the print override sits in @layer base and targets the panels directly", () => {
    expect(css).toMatch(/@layer base \{\s*\.recipe-print > \[hidden\] \{\s*display: flex !important;/);
  });

  test("no unlayered `.recipe-print [hidden]` rule is left (it would lose the cascade)", () => {
    expect(css).not.toMatch(/^\s{2}\.recipe-print \[hidden\]/m);
  });
});

describe("phone detail hides its action row in print", () => {
  // What both recipe pages show below the hero, the household's and the one behind a share link (ADR 0023).
  const page = readFileSync(join(import.meta.dir, "components/RecipeBody.tsx"), "utf8");

  // The servings scaler and "Zur Einkaufsliste" are interactive controls (m4 plan §9.8, m7 O1): in every
  // branch the nearest `data-print="hide"` above them must be their own wrapper. On the phone the wrapper
  // sits inside the `hidden={activeTab ...}` panel, so it has to come AFTER that panel's opening tag.
  const targets = ["<ServingsScaler", 't("recipe.recipes.detail.addToShoppingList")'];

  test("both pages hand it the `.recipe-print` it must stand in directly", () => {
    for (const file of ["RecipeDetailPage.tsx", "SharedRecipePage.tsx"]) {
      const source = readFileSync(join(import.meta.dir, file), "utf8");
      expect(source, file).toMatch(/<article className="recipe-print [^"]*">[\s\S]*^ {6}<RecipeBody/m);
      expect(source, file).toContain('import "./print.css";');
    }
  });

  for (const needle of targets) {
    test(`every ${needle} sits under a data-print="hide" wrapper opened after its panel`, () => {
      const positions: number[] = [];
      for (let at = page.indexOf(needle); at !== -1; at = page.indexOf(needle, at + 1)) positions.push(at);
      expect(positions.length).toBeGreaterThanOrEqual(2);
      for (const pos of positions) {
        const before = page.slice(0, pos);
        const hide = before.lastIndexOf('data-print="hide"');
        const panel = before.lastIndexOf("hidden={activeTab");
        expect(hide).toBeGreaterThan(panel);
      }
    });
  }
});
