// The module tones (ADR 0020). A module owns one tone; the text that lies on it must be readable in both themes, so a
// tenth tone, or a changed hex, is measured here before anybody sees it (WCAG 2: 4.5:1 for text).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ModuleTone } from "@/modules/types";

const THEME = readFileSync(join(import.meta.dir, "theme.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Every `ModuleTone`; the record makes a tone that is missing here a type error. */
const MODULE_TONES = Object.keys({
  lime: true,
  periwinkle: true,
  apricot: true,
  aqua: true,
  pink: true,
  violet: true,
  mint: true,
  sky: true,
} satisfies Record<ModuleTone, true>);
const TONES = ["sun", ...MODULE_TONES];

const INK = "#15181e";

function body(head: string): string {
  const start = THEME.indexOf(head);
  if (start < 0) throw new Error(`no ${head}`);
  return THEME.slice(THEME.indexOf("{", start) + 1, THEME.indexOf("}", start));
}
const token = (block: string, name: string) => block.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6});`))?.[1] ?? "";

const light = body(':root[data-theme="light"]');
const dark = body(':root[data-theme="dark"]');
const solid = (tone: string) => token(body(`[data-tone="${tone}"]`), "--tone");

function luminance(hex: string): number {
  const channel = (offset: number) => {
    const c = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe("the module tones (ADR 0020)", () => {
  test("every tone has its rule and its tint in both themes", () => {
    for (const tone of TONES) {
      expect(solid(tone), tone).toMatch(/^#[0-9a-f]{6}$/);
      for (const block of [light, dark]) {
        expect(token(block, `--${tone}-soft`), tone).toMatch(/^#[0-9a-f]{6}$/);
        expect(token(block, `--${tone}-soft-fg`), tone).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });

  test("all text pairs are at least 4.5:1", () => {
    const failures: string[] = [];
    const check = (what: string, text: string, ground: string) => {
      const ratio = contrast(text, ground);
      if (ratio < 4.5) failures.push(`${what}: ${text} on ${ground} is ${ratio.toFixed(2)}`);
    };
    for (const tone of TONES) {
      check(`${tone}: ink on the solid`, INK, solid(tone));
      check(`${tone}: light, text on the tint`, token(light, `--${tone}-soft-fg`), token(light, `--${tone}-soft`));
      check(`${tone}: dark, text on the tint`, token(dark, `--${tone}-soft-fg`), token(dark, `--${tone}-soft`));
      // The dark header band: the solid as text on the deep tint.
      check(`${tone}: dark, the band's title`, solid(tone), token(dark, `--${tone}-soft`));
      // Links (`--brand-text`): the tint's text colour in light, the solid in dark, on the page and on a card.
      for (const ground of ["--bg", "--surface"]) {
        check(`${tone}: light link`, token(light, `--${tone}-soft-fg`), token(light, ground));
        check(`${tone}: dark link`, solid(tone), token(dark, ground));
      }
    }
    for (const [scheme, block] of Object.entries({ light, dark })) {
      for (const text of ["--fg", "--fg-body", "--fg-muted", "--fg-subtle", "--fg-faint"]) {
        for (const ground of ["--bg", "--surface", "--surface-2"]) {
          check(`${scheme} ${text} on ${ground}`, token(block, text), token(block, ground));
        }
      }
      for (const kind of ["success", "warning", "danger"]) {
        check(`${scheme} ${kind}`, token(block, `--${kind}-soft-fg`), token(block, `--${kind}-soft`));
        check(`${scheme} ${kind} text`, token(block, `--${kind}`), token(block, "--surface"));
      }
      for (let person = 1; person <= 6; person += 1) {
        check(`${scheme} person ${person}`, token(block, "--person-fg"), token(block, `--person-${person}`));
      }
    }
    expect(failures).toEqual([]);
  });
});
