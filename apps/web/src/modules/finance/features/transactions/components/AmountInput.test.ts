/**
 * Guard for the M4 review finding "the € sign overlaps the amount in AmountInput". The digits, the sign and the euro
 * glyph are flex siblings on one baseline: nothing is positioned over the input, the glyph never shrinks, and the input
 * takes the width of a hidden copy of its text, so an overlap has no way back in. There is no DOM in `bun test`, so this reads the source;
 * the headless run measures the real boxes.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const source = readFileSync(join(import.meta.dir, "AmountInput.tsx"), "utf8");

describe("AmountInput currency glyph", () => {
  const group = source.match(/<label[\s\S]*?<\/label>/)?.[0] ?? "";
  const input = group.match(/<input[\s\S]*?\/>/)?.[0] ?? "";
  const glyph = group.match(/<span\s+aria-hidden="true"[^>]*data-amount-currency[^>]*>/)?.[0] ?? "";

  test("finds the group, the input and the glyph", () => {
    expect(group).not.toBe("");
    expect(input).not.toBe("");
    expect(glyph).not.toBe("");
  });

  test("the group is one flex line and nothing in it is positioned over the input", () => {
    expect(group.match(/<label[\s\S]*?>/)?.[0]).toMatch(/[\s"]flex[\s"][\s\S]*items-baseline/);
    expect(group).not.toMatch(/[\s"](absolute|fixed|-m[lrxs]?-\S+)[\s"]/);
  });

  test("the glyph comes after the input and keeps its width; the input is the one that gives way", () => {
    expect(group.indexOf(glyph)).toBeGreaterThan(group.indexOf(input));
    expect(glyph).toContain("shrink-0");
    expect(group).toMatch(/<span className="grid min-w-0 shrink">/);
    expect(input).toMatch(/[\s"]w-full min-w-0[\s"]/);
  });

  test("the input's cell is as wide as its text: a hidden copy of the text sits in the same grid cell", () => {
    const sizer = group.match(/<span\s+aria-hidden="true"\s+data-amount-sizer[\s\S]*?<\/span>/)?.[0] ?? "";
    expect(sizer).toContain("{text || placeholder}");
    for (const part of [sizer, input]) expect(part).toContain("col-start-1 row-start-1");
  });
});

describe("AmountInput buffer and focus (M3b-T03, toon-finance gotchas 58 and 59)", () => {
  test("the input carries data-autofocus when autoFocus is set, so the Dialog finds it before the close button", () => {
    expect(source).toContain('data-autofocus={autoFocus ? "" : undefined}');
  });

  test("the text buffer follows a change from outside, compared against the last value it emitted itself", () => {
    expect(source).toContain("const [emitted, setEmitted] = useState<number | null>(valueCents);");
    expect(source).toMatch(/if \(valueCents !== emitted\) \{\s*setEmitted\(valueCents\);\s*setText\(/);
  });

  test("typing records what it emitted, so a parse of '12,' is not rewritten to '12,00'", () => {
    const commit = source.match(/function commit\([\s\S]*?\n  \}\n/)?.[0] ?? "";
    expect(commit).toContain("setEmitted(cents);");
    expect(commit.indexOf("setEmitted(cents);")).toBeLessThan(commit.indexOf("onChange(cents);"));
  });
});
