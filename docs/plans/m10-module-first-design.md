# M10 — module-first design: plan and record

**Status: done (2026-12-22).** Base commit `a527b50`, branch `redesign-module-shell`. The decision is ADR 0020
(`docs/adr/0020-module-first-design.md`); the SPEC text it changes is D1, D5, D6, §2, §3 and §5.

The owner asked for a redesign that carries any number of modules, first for phones and tablets, with a new colour scheme,
approved the drawings (Heute, Alle Module, the + sheet, five recipe screens, two finance screens, the calendar and three
tablet screens), and asked for every view in a dark and a light theme.

## 1. Rules for every screen

- Light and dark are of equal standing. Only semantic tokens; a screen never names a tone or a hex.
- `ScreenHeader` first. One primary action per screen. A detail or a form has a back arrow and no dock.
- Phone 360 and 390 px, small tablet 768, landscape tablet 1024 and desktop 1440: no horizontal scrolling, targets of at
  least 44 px, two columns from `lg` where a screen has two things to show.
- No new feature: what a screen could do, it still can. New German only where the screen changed, listed in
  `scripts/i18n-check.ts`.

## 2. Tasks

| Task | What | Verify |
| --- | --- | --- |
| T01 | Tokens, tones, fonts, primitives (`apps/web/src/styles/`, `apps/web/src/components/ui/`) | `styles/*.test.ts`, contrast of every pair |
| T02 | Shell: dock, rail, `ScreenHeader`, + sheet, and the module contract (`apps/web/src/modules/types.ts`) | `components/layout/nav-items.test.ts` |
| T03 | Heute, Alle Module, Gruppen, Profil, the sign-in pages, banners, dialogs, app icon, mail colours | `core/features/screen-header.test.ts`, screenshots |
| T04 | Recipe: every screen of `modules/recipe` | the module's tests, screenshots |
| T05 | Finance: every screen of `modules/finance` | the module's tests, screenshots |
| T06 | Calendar: every screen of `modules/calendar` | the module's tests, screenshots |
| T07 | Guards, strings, SPEC, module docs, gates, the headless pass over every route in both themes | section 3 |

T01 to T03 came first; T04 to T06 ran side by side in one working tree, each in its own directory.

## 3. Integration record

- `bun run typecheck` exit 0; `bun run lint` exit 0; `bun test` 15898 pass, 1 skip, 0 fail in 232 files; `bun run i18n:check`
  parity OK, 152 leftover-German lines (comments and recipe vocabulary; 148 before); `bun run build` 77 files; `repos/` untouched.
- Headless pass on the built app with demo data: 32 routes, both themes, 360x740, 390x844, 820x1180 and 1180x820 (256 pages):
  no element beyond the right edge, no console error. The sign-in pages at 360 and 1180.
- The shopping row by touch: a tap on the name checks off, a press-and-hold opens the details and checks nothing off, the
  "…" button (from `sm`) opens them too.
- The recipe detail printed to PDF from 390 and 1440.

Not seen: a real phone or tablet, Safari; the photo card of the import (OCR is off in the demo copy); finance's invite state,
claim-link and income dialogs, and the recalculation dialog with deviations.

## 4. What changed vs plan

- The first draft of the shopping row checked off by its circle only and opened the details on a tap. Taken back: the
  whole row is the target (`docs/modules/recipe.md` H12).
- The library lost its week strip and the recently-cooked shelf: the section Wochenplan and the chip "Kürzlich gekocht" are
  one tap away in the same header.
- The drawings' search across modules and the cook mode's timer are not built (`docs/open-work.md` X-15).
- Printing in the dark theme used pale text; `print.css` now prints everything in ink.
