// The design-system guard (SPEC D5, M4-T08). It makes the M4 exit greps permanent in `bun test`:
// the Table D rules of docs/plans/m4-design-pass.md §2, with the pins of ADR 0020 (which drew every screen
// anew and left no recipe exception). A new violation anywhere fails here with file:line and the rule.
//
// Sources of the rules: toon-recipe CLAUDE.md ("THE PALETTE IS DECLARED FOUR TIMES AND THE TWO
// [data-theme] BLOCKS ONLY OVERRIDE WHAT THEY NAME", "THE DISPLAY FAMILY SHIPS EXACTLY ONE WEIGHT",
// "features/recipes/print.css is invisible to all five gates", "controlClasses carries min-w-0").
// Comment lines (trimmed line starting with `*`, `//`, `/*`, `{/*`) are never scanned.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const WEB_ROOT = join(import.meta.dir, "..", "..");
const SRC = join(WEB_ROOT, "src");
const SELF = join(import.meta.dir, "design-system.test.ts");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const rel = (file: string) => relative(SRC, file).split(sep).join("/");
const relWeb = (file: string) => relative(WEB_ROOT, file).split(sep).join("/");

const ALL_FILES = walk(SRC);
// Shipped source: ts/tsx that is not a test.
const SOURCE_FILES = ALL_FILES.filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));

const COMMENT_START = /^(\*|\/\/|\/\*|\{\/\*)/;
interface Line {
  file: string;
  n: number;
  text: string;
}

const lineCache = new Map<string, Line[]>();
/** Non-comment lines of a file. */
function codeLines(file: string): Line[] {
  const cached = lineCache.get(file);
  if (cached) return cached;
  const lines: Line[] = [];
  let inBlock = false;
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((text, i) => {
      const trimmed = text.trim();
      if (inBlock) {
        if (trimmed.includes("*/")) inBlock = false;
        return;
      }
      // A multi-line block comment (or JSX comment) opened on a line of its own.
      if (/^(\/\*|\{\/\*)/.test(trimmed) && !trimmed.includes("*/")) {
        inBlock = true;
        return;
      }
      if (!COMMENT_START.test(trimmed)) lines.push({ file, n: i + 1, text });
    });
  lineCache.set(file, lines);
  return lines;
}

function scan(files: string[], test: (line: Line) => boolean): Line[] {
  return files.flatMap((f) => codeLines(f).filter(test));
}

/** Every quoted string literal ("…", '…', `…`) on a line. */
function literals(text: string): string[] {
  return text.match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g) ?? [];
}

const hasLiteral = (line: Line, pred: (s: string) => boolean) => literals(line.text).some(pred);

function report(rule: string, hits: Line[]): string {
  if (hits.length === 0) return "";
  return `${rule}\n` + hits.map((h) => `  ${rel(h.file)}:${h.n}: ${h.text.trim()}`).join("\n");
}

function expectNone(rule: string, hits: Line[]) {
  expect(report(rule, hits)).toBe("");
}

// --- (a) theme.css: the palette is declared four times --------------------------------------------
// The override set is 66 custom properties since ADR 0020: neutrals, status colours, a tint and its text per module
// tone, the calendar's eleven (styles/calendar-tokens.test.ts) and `--dim`, which the tone rules below the four blocks
// mix with. styles/tone-tokens.test.ts measures the contrast.

function cssBlocks(css: string): string[] {
  // Split into top-level blocks by brace depth (comments contain no braces).
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const blocks: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < stripped.length; i++) {
    if (stripped[i] === "{") depth++;
    else if (stripped[i] === "}") {
      depth--;
      if (depth === 0) {
        blocks.push(stripped.slice(start, i + 1).trim());
        start = i + 1;
      }
    }
  }
  return blocks;
}

function customProps(block: string): Set<string> {
  return new Set([...block.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map((m) => m[1]!));
}

describe("(a) theme.css declares the palette four times (R CLAUDE.md, D5)", () => {
  const blocks = cssBlocks(readFileSync(join(SRC, "styles", "theme.css"), "utf8"));
  const find = (head: string) => blocks.find((b) => b.startsWith(head));
  const root = find(":root {");
  const media = find("@media (prefers-color-scheme: dark)");
  const light = find(':root[data-theme="light"]');
  const dark = find(':root[data-theme="dark"]');

  test("the four blocks exist, :root first", () => {
    expect(blocks[0]?.startsWith(":root {")).toBe(true);
    expect(media).toBeDefined();
    expect(light).toBeDefined();
    expect(dark).toBeDefined();
  });

  const rootProps = customProps(root ?? "");
  // The media block wraps a `:root:not([data-theme="light"])` rule; its custom properties are the
  // same declaration list.
  const mediaProps = customProps(media ?? "");
  const lightProps = customProps(light ?? "");
  const darkProps = customProps(dark ?? "");

  test("the three override blocks define the same custom-property set", () => {
    const sorted = (s: Set<string>) => [...s].sort();
    expect(mediaProps.size).toBeGreaterThan(0);
    expect(sorted(lightProps)).toEqual(sorted(mediaProps));
    expect(sorted(darkProps)).toEqual(sorted(mediaProps));
  });

  test("the override set is 66 tokens", () => {
    expect(mediaProps.size).toBe(66);
  });

  test(":root contains the override set", () => {
    const missing = [...mediaProps].filter((p) => !rootProps.has(p));
    expect(missing).toEqual([]);
  });

  test("every var(--x) behind a --color-*/--shadow-* @theme line is declared", () => {
    const index = readFileSync(join(SRC, "styles", "index.css"), "utf8");
    const used = new Set<string>();
    for (const line of index.split("\n")) {
      if (!/^\s*--(color|shadow)-[a-z0-9-]+\s*:/.test(line)) continue;
      for (const m of line.matchAll(/var\((--[a-z0-9-]+)/gi)) used.add(m[1]!);
    }
    expect(used.size).toBeGreaterThan(0);
    // What a tone means (`--tone`, `--brand*`, `--band*`) is derived in the rules after the four blocks.
    const derived = customProps(
      blocks.filter((b) => b.includes("[data-tone]") || b.includes('[data-tone="sun"]')).join(),
    );
    const missing = [...used].filter((p) => !mediaProps.has(p) && !rootProps.has(p) && !derived.has(p));
    expect(missing).toEqual([]);
  });
});

// --- (b) no Google Fonts ---------------------------------------------------------------------------

describe("(b) fonts are self-hosted", () => {
  test("no fonts.googleapis / fonts.gstatic in the web package", () => {
    const files = [
      join(WEB_ROOT, "index.html"),
      join(WEB_ROOT, "build.ts"),
      join(WEB_ROOT, "pwa-manifest.ts"),
      ...ALL_FILES.filter((f) => f !== SELF),
    ];
    const hits = files.flatMap((f) =>
      readFileSync(f, "utf8")
        .split("\n")
        .flatMap((text, i) =>
          /fonts\.(googleapis|gstatic)/.test(text) ? [`  ${relWeb(f)}:${i + 1}: ${text.trim()}`] : [],
        ),
    );
    expect(hits.length ? `Fonts are self-hosted (styles/fonts.css, D5):\n${hits.join("\n")}` : "").toBe("");
  });
});

// --- (c) no arbitrary text sizes ------------------------------------------------------------------

describe("(c) type comes from the scale (Table D D-1)", () => {
  test("no arbitrary text-[…] size anywhere", () => {
    expectNone(
      "Table D D-1: type comes from the scale in styles/index.css, never text-[…]:",
      scan(SOURCE_FILES, (l) => /text-\[\d[\d.]*(px|rem|em)\]/.test(l.text)),
    );
  });
});

// --- (d)-(i) string-literal rules ------------------------------------------------------------------

describe("Table D string-literal rules", () => {
  test("(d) bottom-0 only on the dock (D-5)", () => {
    const allowed = new Set(["components/layout/Dock.tsx"]);
    const hits = scan(
      SOURCE_FILES.filter((f) => !allowed.has(rel(f))),
      (l) => hasLiteral(l, (s) => /(^|[\s"'`:])bottom-0(?![\w-])/.test(s)),
    );
    expectNone(
      'Table D D-5: a bottom action bar is `sticky bottom-tabbar`, never `bottom-0` (R CLAUDE.md "A bottom action bar needs bottom-tabbar"):',
      hits,
    );
  });

  test("(e) font-display only ever in its one weight, 700 (D-1)", () => {
    const hits = scan(SOURCE_FILES, (l) =>
      hasLiteral(
        l,
        (s) => /(^|\s)font-display(\s|$)/.test(s) && /(^|\s)font-(normal|medium|semibold|extrabold)(\s|$)/.test(s),
      ),
    );
    expectNone(
      "Table D D-1: Bricolage Grotesque ships as 700 only (styles/fonts.css), so another weight is a browser's fake:",
      hits,
    );
  });

  test("(f) px-safe / -mx-gutter / top-topbar / bleed-gutter rules (D-3, D-5)", () => {
    expectNone(
      'Table D D-3: never px-<n>/px-gutter beside px-safe (R CLAUDE.md "NEVER write px-4 px-safe"):',
      scan(SOURCE_FILES, (l) =>
        hasLiteral(l, (s) => /(^|\s)px-safe(\s|$)/.test(s) && /(^|\s)px-(\d[\d.]*|gutter)(\s|$)/.test(s)),
      ),
    );
    expectNone(
      "Table D D-3: `-mx-gutter` is not a utility in this app; bleed with .bleed-gutter / .bleed-gutter-inset:",
      scan(SOURCE_FILES, (l) => l.text.includes("-mx-gutter")),
    );
    expectNone(
      "Table D D-5: `top-topbar` is dead (no TopBar any more); a sticky top element uses top-0:",
      scan(SOURCE_FILES, (l) => l.text.includes("top-topbar")),
    );
    expectNone(
      "Table D D-3: .bleed-gutter* cannot be undone by lg:mx-0 / lg:px-0 (hand-written utilities are emitted after Tailwind's); bleed at every width:",
      scan(SOURCE_FILES, (l) =>
        hasLiteral(l, (s) => /(^|\s)bleed-gutter(-inset)?(\s|$)/.test(s) && /(^|\s)lg:(mx|px)-0(\s|$)/.test(s)),
      ),
    );
  });

  test("(g) no hand-rolled uppercase label (D-1, ADR 0020: labels are sentence case)", () => {
    expectNone(
      "Table D D-1: a small label is `.eyebrow` (styles/index.css), never `uppercase tracking-*`:",
      scan(SOURCE_FILES, (l) => hasLiteral(l, (s) => /(^|\s)uppercase(\s|$)/.test(s) && /(^|\s)tracking-/.test(s))),
    );
  });

  test("(h) no arrow/check/chevron glyph as text (D-7)", () => {
    expectNone(
      "Table D D-7: no arrow/chevron/check/ellipsis glyph as text; use lucide icons with aria-hidden:",
      scan(SOURCE_FILES, (l) => /[→←✓▾⋯]/.test(l.text)),
    );
  });

  test("(i) no arbitrary grid template with a bare 1fr (D-4)", () => {
    const hits = scan(SOURCE_FILES, (l) =>
      hasLiteral(l, (s) => {
        for (const m of s.matchAll(/grid-(cols|rows)-\[([^\]]*)\]/g)) {
          // strip every minmax(0,Nfr) form, then look for a remaining bare fr track
          const rest = m[2]!.replace(/minmax\(0,\s*[\d.]+fr\)/g, "");
          if (/(^|[^\w.])[\d.]*fr(?!\w)/.test(rest)) return true;
        }
        return false;
      }),
    );
    expectNone(
      'Table D D-4: a grid track holding a control is `minmax(0,1fr)`, never a bare `1fr` (R CLAUDE.md "controlClasses carries min-w-0"):',
      hits,
    );
  });

  test("(k) a grid with columns from a breakpoint names its phone column", () => {
    // Without `grid-cols-1` (minmax(0, 1fr)) the phone's one column is `auto`: it grows with its longest word, and
    // Chrome on Android zooms the whole page out to it (the dock ends up below the screen).
    expectNone(
      "grid without a phone column: add grid-cols-1",
      scan(SOURCE_FILES, (l) =>
        hasLiteral(
          l,
          (s) => /(^|\s)grid(\s|$)/.test(s) && /(^|\s)(sm|md|lg|xl):grid-cols-/.test(s) && !/(^|\s)grid-cols-/.test(s),
        ),
      ),
    );
  });

  test("(j) data-app-shell only on header/nav/aside, and print.css still hides them", () => {
    const hits: Line[] = [];
    for (const f of SOURCE_FILES) {
      const lines = codeLines(f);
      for (const l of lines) {
        if (!l.text.includes("data-app-shell")) continue;
        // The attribute may sit on the opening tag's line or on a following attribute line;
        // look back to the nearest `<tag` opener in the raw file.
        const raw = readFileSync(f, "utf8").split("\n");
        let tag: string | undefined;
        for (let i = l.n - 1; i >= 0 && i >= l.n - 15; i--) {
          const m = raw[i]!.match(/<([A-Za-z][\w.]*)/g);
          if (m) {
            tag = m[m.length - 1]!.slice(1);
            break;
          }
        }
        if (!tag || !["header", "nav", "aside"].includes(tag)) hits.push(l);
      }
    }
    expectNone(
      'Table D (R CLAUDE.md "print.css is invisible to all five gates"): data-app-shell goes only on <header>, <nav>, <aside> elements:',
      hits,
    );
    const printCss = readFileSync(join(SRC, "modules", "recipe", "features", "recipes", "print.css"), "utf8");
    for (const sel of [
      "header[data-app-shell]",
      "nav[data-app-shell]",
      "aside[data-app-shell]",
      '[data-print="hide"]',
    ]) {
      expect(printCss.includes(sel)).toBe(true);
    }
  });
});
