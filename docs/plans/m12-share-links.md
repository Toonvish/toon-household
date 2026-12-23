# M12 — share links: plan and record

**Status: done (2026-12-23).** Base commit `3e0655f7a`, branch `feat/share-links`. The decision is ADR 0023
(`docs/adr/0023-share-links.md`); the SPEC text it changes is D4, D8 and §2.

The owner asked for read-only recipes by link for people who are not logged in, and for notes and lists that everybody with a
link can edit.

## 1. Tasks

| Task | What | Verify |
| --- | --- | --- |
| T01 | Core: `share_links`, migration `0008`, `ShareLinks`, the public prefix, the log redaction | `apps/api/test/share-links.test.ts`, `apps/api/test/modules-public.test.ts` |
| T02 | Recipe and notes routes, household side and public side | the same, the cross-household sweeps |
| T03 | Web: `ShareLinkDialog`, `SharedShell`, `sharedRoutes`; `RecipeBody`, `NoteContent` and `NoteEditForm` for both kinds of page | `apps/web/src/modules/module-contract.test.ts`, headless pass |
| T04 | Guards, docs, gates | section 2 |

## 2. Integration record

- `bun run typecheck` exit 0; `bun run lint` exit 0; `bun test` 16121 pass, 1 skip, 0 fail in 255 files; `bun run i18n:check` parity OK, 174
  leftover-German lines, as before; the web JS is 546 kB gzipped in 97 files; `repos/` untouched.
- Migration `0008` on a copy of the production database (state before M11): one empty table more, integrity and foreign keys fine.

- Headless pass on the built app with demo data, a member and a visitor without a cookie at the same time: make, copy and end a link, read, scale, cook
  from and print a recipe, add, tick and edit a list, a conflict of two editors, unsaved input, offline, an ended link on an open
  page. 390x844 dark, 360x780 light with a 1.3 font, 1180x820 light: nothing beyond the right edge.

Not seen: a real phone, Safari, the phone's own share sheet.

## 3. What changed vs plan

- The visitor pages stood at the very top edge: `--inset-top` is defined on `.shell-column`, which the new frame lacked.
- `…/recipes/:id/share` matched the service worker's `network-first` rule for recipes and would have shown an ended link as
  still there. It has a `network-only` rule before it.
