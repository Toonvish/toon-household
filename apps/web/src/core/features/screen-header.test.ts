/**
 * Every core shell screen starts with `ScreenHeader` (ADR 0020), in every state it can be in: `<main>` has no top
 * padding, so a screen without it runs under the status bar and has no way back. The module screens have their own
 * guards. There is no DOM in `bun test`, so it reads the sources.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Screen -> how many of its render paths carry the header (loading, error, content). */
const SCREENS = {
  "home/HomePage.tsx": 1,
  "home/ModulesPage.tsx": 1,
  "settings/SettingsPage.tsx": 1,
  "households/HouseholdsPage.tsx": 1,
  "households/HouseholdDetailPage.tsx": 3,
} as const;

const read = (screen: string) => readFileSync(join(import.meta.dir, screen), "utf8");

describe("core screen header", () => {
  for (const [screen, count] of Object.entries(SCREENS)) {
    test(`${screen} renders <ScreenHeader> on every path`, () => {
      expect(read(screen).match(/<ScreenHeader[\s/>]/g)?.length).toBe(count);
    });
  }

  test("the screens behind Alle Module lead back", () => {
    for (const screen of ["settings/SettingsPage.tsx", "households/HouseholdsPage.tsx"]) {
      expect(read(screen)).toContain('back={{ to: "/modules"');
    }
    expect(read("households/HouseholdDetailPage.tsx")).toContain('back = { to: "/households"');
  });
});
