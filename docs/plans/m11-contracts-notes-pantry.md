# M11 — contracts, notes and pantry: plan and record

**Status: done (2026-12-23).** Base commit `40ea2f0fe`, branch `feat/contracts-notes-pantry`. The decision is ADR 0022
(`docs/adr/0022-contracts-notes-pantry.md`); the SPEC text it changes is D2, D6, D7, D10, §2 and §3.

The owner asked which modules a household app like this lacks, chose three of the proposals and asked for their design and
implementation: Verträge & Geräte, Notizen & Listen, Vorrat. Push notifications were not chosen (`docs/open-work.md` X-9).

## 1. Tasks

| Task | What | Verify |
| --- | --- | --- |
| T01 | Design of the screens, phone and tablet, dark and light | drawings, held by the owner |
| T02 | Shared: core `dates.ts` and `money.ts`; schemas and pure logic of the three modules | `packages/shared/test/` |
| T03 | API: tables, migration `0007`, services, routes, demo data | `apps/api/test/{contracts,notes,pantry}-module.test.ts` |
| T04 | Web core: `FormBar`, `ListRow`, the draft form, online writes, `useShoppingTarget` | type check, the module tests |
| T05 | The three web modules | `apps/web/src/modules/module-contract.test.ts`, headless pass |
| T06 | Guards, docs, gates | section 2 |

## 2. Integration record

- `bun run typecheck` exit 0; `bun run lint` exit 0; `bun test` 16084 pass, 1 skip, 0 fail in 253 files; `bun run i18n:check` parity OK, 174
  leftover-German lines (comments, demo data and recipe vocabulary); the web JS is 532 kB gzipped in 84 files; `repos/` untouched.
- Headless pass on the built app with demo data: 25 screens in the dark theme at 360 px, the sections in light and at
  1180x820. With very long texts, 24 screens at 320, 360, 393 and 800 px and at font sizes 1 and 1.3 (120 pages): nothing
  beyond the right edge, no sideways scrolling.
- Click-through of the three modules: create, edit, refuse, delete, undo, photos, a conflict of two editors, the pantry's
  missing things on the recipe module's shopping list, no question about unsaved input after a save.

Not seen: a real phone or tablet, Safari, taking a photo with a phone's camera.

## 3. What changed vs plan

- The parallel-steps test found that two write transactions of one process blocked each other for 5 s and failed
  (`docs/open-work.md` O-13, known since ADR 0019). Fixed in the database client, for every module.
- A `PATCH` of a pantry item to nothing without a minimum left an entry no screen showed. It is refused now.
- Long German words: `apps/web/src/lib/long-word.ts` picks a smaller heading where a word would not fit.
