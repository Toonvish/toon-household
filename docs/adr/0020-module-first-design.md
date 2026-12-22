# 0020: A design built around modules (replaces D5's look, reworks D6; supersedes ADR 0010 and the tab rule of ADR 0016)

Date: 2026-12-22

## Context

The shell was drawn for two apps put side by side. Inside a module the tab bar became that module's own, so the way to
another module was a chip in the header, and Home was a stack of cards each module designed alone. With the calendar the
phone bar was full (ADR 0016 allowed three module tabs and said a fourth needs a new decision), and all modules shared one
terracotta-on-sand palette, so nothing told them apart. The owner asked for a redesign that carries any number of modules,
for phones and tablets first, with a new colour scheme, and with a dark and a light theme of equal standing. The approved
drawings are the owner's; this record and `apps/web/src/styles/theme.css` are what the repository holds of them.

## Decision

1. **One colour per module.** `WebModule.tone` names one of eight tones (`lime`, `periwinkle`, `apricot`, `aqua`, `pink`,
   `violet`, `mint`, `sky`); the core's is `sun`. Recipe is lime, finance periwinkle, the calendar apricot. The ground is
   neutral in both themes. The shell sets `data-tone` on `<html>`, so a screen and its sheets speak the module's tone
   through `--brand*` and `--band*`; a screen never names a tone.
2. **The two themes read a tone differently.** Light: the header band is the bright solid with ink text, and buttons are
   ink. Dark: the band is the deep tint with the solid as text, and buttons are the solid with ink text. The rules are
   written once and mix with `--dim`. Status colours (success, warning, danger) never come from a tone.
3. **The dock is constant.** Heute, at most three enabled modules in registry order, Alle, and a round + beside it: a
   floating dock on phones and portrait tablets, a rail from `lg`. It is the same on every screen. It shows on top-level
   screens only; a detail, a form or a review has a back arrow and its own action bar.
4. **A module's sections are tabs in its header band.** `sections` may be any number and scroll sideways. This replaces
   the "exactly three nav items plus sidebar-only ones" rule: nothing is sidebar-only any more.
5. **`ScreenHeader` is the one header.** It replaces `PhoneHeaderRow`, `SideNav`'s head and the module switcher. The
   household is switched on Heute (the members' faces), and Gruppen and Profil are reached through Alle.
6. **Modules feed the core's screens through the manifest.** Heute shows each module's `todayBlocks` and merges every
   module's `dayItems` into one list, "Demnächst". Alle (`/modules`) shows each module's `statusLine` and its sections.
   The + opens one sheet with every module's `createActions` and an optional `quickAdd` field.
7. **Type and shape.** Bricolage Grotesque (700, self-hosted) for headings, Figtree for everything else. Cards have no
   border, controls are pills, labels are sentence case (no `.eyebrow` capitals).

## Consequences

- A new module needs a manifest, a free tone and its screens; no shell file changes. A fourth module does not get a place
  in the dock, it appears on Alle and on Heute. `apps/web/src/components/layout/nav-items.test.ts` pins the rules and that
  no two modules share a tone.
- With more than eight modules a tone has to be added to `theme.css`; `apps/web/src/styles/tone-tokens.test.ts` measures
  every text pair of every tone in both themes (4.5:1).
- The override set of `theme.css` is 66 tokens in four blocks. The rules of `docs/plans/m4-design-pass.md` Table D stay,
  with the pins of `apps/web/src/styles/design-system.test.ts` updated to the new screens.
- A manifest's blocks, status line and quick-add field are in its static import graph and stay free of the shell.
- German copy changes with the screens that changed: Home is "Heute", the calendar's first section is "Agenda". The new
  strings are listed in `scripts/i18n-check.ts`.
- `docs/design/recipe-redesign/` is history: the record of the design this one replaces.
- Not built although drawn: a search across modules. Not decided: choosing which three modules get the dock's places
  (`docs/open-work.md` D-9, X-15).
