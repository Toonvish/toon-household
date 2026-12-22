/**
 * Guard for "every finance screen says where you are" (first the M3 review finding "no chips on the landing screen",
 * now ADR 0020): EVERY screen the finance route tree lazy-loads must open with the module's `PageHeader`, the shell's
 * `ScreenHeader` plus the note about bookings that wait for the network, in its loading and error states too. There is
 * no DOM in `bun test`, so this reads the sources: the screen list comes from `routes.tsx` itself, so a new screen is
 * covered without editing here.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const dir = import.meta.dir;
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

const routeSource = read("routes.tsx");
const screens = [...routeSource.matchAll(/import\(\s*"(\.\/features\/[^"]+)"\s*\)/g)].map((m) => `${m[1]}.tsx`);

/** The top-level `return`s of a component that render something, and the ones that do so without a header. */
function returnsWithoutHeader(source: string): string[] {
  const component = source.slice(source.search(/export (default )?function \w+(Page|Gate|State)\(/));
  const own = component.slice(0, component.search(/\n\}\n/));
  return [...own.matchAll(/\n( {2}| {4}|.*\) )return (<[^;]*>|\([\s\S]*?\n\1\));/g)]
    .map((match) => match[2] ?? "")
    .filter((jsx) => jsx.includes("<") && !/<(PageHeader|ScreenHeader)[\s/>]|\{header\(/.test(jsx));
}

describe("finance screen headers", () => {
  test("routes.tsx lazy-loads the screens this test expects", () => {
    expect(screens.length).toBeGreaterThanOrEqual(8);
    expect(screens).toContain("./features/overview/OverviewPage.tsx");
    expect(screens).toContain("./features/plan/PlanPage.tsx");
  });

  for (const screen of screens.filter((path) => !path.includes("FinanceGate"))) {
    test(`${screen} renders <PageHeader>, never the shell's header without the sync note`, () => {
      expect(read(screen)).toMatch(/<PageHeader[\s/>]/);
      expect(read(screen)).not.toContain("<ScreenHeader");
    });

    test(`${screen} has the header in every state it returns`, () => {
      expect(returnsWithoutHeader(read(screen))).toEqual([]);
    });
  }

  test("the state scan finds a return without a header", () => {
    const page =
      "export function XPage() {\n  if (a) return <LoadingBlock />;\n  return (\n    <PageHeader />\n  );\n}\n";
    expect(returnsWithoutHeader(page)).toEqual(["<LoadingBlock />"]);
    const early =
      "export function XPage() {\n  if (a) {\n    return (\n      <div />\n    );\n  }\n  return (\n    <PageHeader />\n  );\n}\n";
    expect(returnsWithoutHeader(early)).toHaveLength(1);
  });

  test("the screens below a section have a way back", () => {
    for (const screen of ["TransactionDetailPage", "NewTransactionPage", "EditTransactionPage"]) {
      const source = read(`features/transactions/${screen}.tsx`);
      const headers = source.match(/<PageHeader[\s/>]/g)?.length ?? 0;
      expect(source.match(/\bback=\{/g)?.length).toBe(headers);
    }
  });

  test("the participant gate keeps the header in its loading and error states and for a non-participant", () => {
    expect(read("features/participants/FinanceGate.tsx").match(/<ScreenHeader \/>/g)?.length).toBe(2);
    expect(read("features/participants/NonParticipantState.tsx")).toMatch(/<PageHeader[\s/>]/);
  });

  test("the participant gate adds no wrapper element around the outlet", () => {
    // The only wrapper is the context provider (`QuickAddProvider`, no DOM box; the sheet host is a
    // portal), so the Buchen bar's flex chain from the layout to the page root stays unbroken.
    const gate = read("features/participants/FinanceGate.tsx");
    expect(gate).toMatch(/<QuickAddProvider>\s*<Outlet \/>\s*<QuickAddHost \/>\s*<\/QuickAddProvider>/);
    expect(read("lib/quick-add.tsx")).toContain(
      "<QuickAddContext.Provider value={value}>{children}</QuickAddContext.Provider>",
    );
  });

  test("PageHeader renders the shell's header, then the sync note, as siblings without a wrapper element", () => {
    expect(read("components/PageHeader.tsx")).toMatch(
      /<>\s*<ScreenHeader \{\.\.\.props\} \/>\s*<PendingSyncNote \/>\s*<\/>/,
    );
  });
});
