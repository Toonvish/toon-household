/**
 * Every calendar screen has the shell's header band (ADR 0020), `ScreenHeader` through `CalendarPageHeader`, and the
 * manifest's static graph stays shell-free (CLAUDE.md "A module owns its layout route and its static import graph stays
 * shell-free"). There is no DOM in `bun test`, so this reads the sources; the screen list comes from `routes.tsx`
 * itself, so a new screen is covered without editing here.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const dir = import.meta.dir;
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

const routeSource = read("routes.tsx");
const screens = [...routeSource.matchAll(/import\(\s*"(\.\/features\/[^"]+)"\s*\)/g)].map((m) => `${m[1]}.tsx`);

describe("calendar screen headers", () => {
  test("routes.tsx lazy-loads the eight screens of plan m8 section 5.5 and the feed screen of plan m9 P16", () => {
    expect([...screens].sort()).toEqual(
      [
        "./features/agenda/AgendaPage.tsx",
        "./features/month/MonthPage.tsx",
        "./features/tasks/TasksPage.tsx",
        "./features/entries/NewEntryPage.tsx",
        "./features/entries/OccurrenceDetailPage.tsx",
        "./features/entries/EditEntryPage.tsx",
        "./features/cars/CarsPage.tsx",
        "./features/waste/WastePage.tsx",
        "./features/feed/FeedPage.tsx",
      ].sort(),
    );
  });

  for (const screen of screens) {
    test(`${screen} renders <CalendarPageHeader>`, () => {
      expect(read(screen)).toMatch(/<CalendarPageHeader[\s/>]/);
    });
  }

  test("CalendarPageHeader hands everything to the shell's ScreenHeader", () => {
    expect(read("components/CalendarPageHeader.tsx")).toMatch(/<ScreenHeader \{\.\.\.props\} \/>/);
  });

  test("the manifest's static graph never reaches the shell, the registry or the page header", () => {
    for (const file of [
      "index.ts",
      "routes.tsx",
      "TodayBlock.tsx",
      "StatusLine.tsx",
      "lib/day-items.ts",
      "catalogs/index.ts",
    ]) {
      const source = read(file);
      expect(source).not.toMatch(/from "@\/components\/layout/);
      expect(source).not.toMatch(/from "@\/modules"/);
      expect(source).not.toMatch(/from "[^"]*use-nav-items"/);
      expect(source).not.toMatch(/from "[^"]*CalendarPageHeader"/);
    }
  });
});

describe("the feed screen (plan m9 P16)", () => {
  test("renders CalendarPageHeader without a header action", () => {
    const source = read("features/feed/FeedPage.tsx");
    const headers = [...source.matchAll(/<CalendarPageHeader\b[^>]*\/>/g)].map((m) => m[0]);
    expect(headers.length).toBeGreaterThan(0);
    for (const header of headers) expect(header).not.toContain("actions=");
  });
});

describe("section screens and the screens below them (ADR 0020)", () => {
  test("a screen one step below a section has a back arrow, a section has none", () => {
    const deeper = screens.filter((screen) => /\sback=\{/.test(read(screen)));
    expect(deeper.sort()).toEqual([
      "./features/entries/EditEntryPage.tsx",
      "./features/entries/NewEntryPage.tsx",
      "./features/entries/OccurrenceDetailPage.tsx",
    ]);
  });

  // Three actions fit beside a month's name at 360 px only as icons; the accessible name carries the words.
  test.each([
    ["components/CalendarPageHeader.tsx", 'aria-label={t("calendar.common.newEntry")}'],
    ["features/entries/OccurrenceDetailPage.tsx", 'aria-label={t("calendar.common.edit")}'],
    ["features/waste/WastePage.tsx", 'label={t("calendar.waste.import.open")}'],
    ["features/agenda/AgendaPage.tsx", 'label={t("calendar.agenda.previousWeek")}'],
    ["features/agenda/AgendaPage.tsx", 'label={t("calendar.agenda.nextWeek")}'],
    ["features/month/MonthPage.tsx", 'label={t("calendar.monthView.previous")}'],
    ["features/month/MonthPage.tsx", 'label={t("calendar.monthView.next")}'],
  ])("%s: the icon action has %s", (file, name) => {
    expect(read(file)).toContain(name);
  });

  test("no screen puts a text button into the header", () => {
    for (const screen of screens) {
      const source = read(screen);
      for (const [, actions] of source.matchAll(/<CalendarPageHeader[^]*?actions=\{([^]*?)\n\s*\/?>/g)) {
        expect(actions, screen).not.toMatch(/<Button\b/);
      }
    }
  });
});
