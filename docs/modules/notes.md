# Notes module

**Notizen & Listen**: what the household writes down together, as a text ("Wo ist was?") or as a list to tick (Packliste).
Built 2026-12-23 (ADR 0022, `docs/plans/m11-contracts-notes-pantry.md`). No source repository: every German string is new, admitted by
namespace. Routes and tables: `docs/API.md` "Notes module".

## 1. What the module owns

- **Shared** (`packages/shared/src/modules/notes/`): `limits.ts`, `schemas.ts`, `search.ts` (`sortNotes`, `noteMatches`, `parseNoteItems`: pasted
  lines without their bullets and boxes).
- **API** (`apps/api/src/modules/notes/`): the service `Notes`; the manifest has `seedDemo` and no other hook.
- **Web** (`apps/web/src/modules/notes/`): Alle `/notes`, Listen `/notes/lists`, Archiv `/notes/archive` (one component, `NoteBoard`), the note
  itself, a form for a new one and one for editing, the same two behind a share link (`apps/web/src/modules/notes/shared-routes.tsx`), and on Heute the pinned list changed last while something on it is open.

## 2. Gotchas

- **`updatedAt` is the version of the content.** Ticking, pinning and archiving do not move it, so a tick by one person never
  makes another person's edit a conflict. The edit form sends `expectedUpdatedAt`; on `409 notes_changed` it asks whether to
  overwrite.
- **An existing list is edited entry by entry, a new one is typed as lines.** Editing it as one text would lose the ids, and
  with them the ticks.
- **Ticks run one after the other and only the last one refetches** (`useNoteTicks`). A refetch between two quick taps would
  show the second box open again for a moment.
- **A share link lets people without an account write (ADR 0023).** `components/NoteContent.tsx` and `components/NoteEditForm.tsx` show both the
  household's note and the shared one; what differs is where a change goes (`lib/queries.ts`, `lib/shared.ts`). What only a member may do never
  goes into these components.
- **A shared note is polled every five seconds** while it is on the screen, on both sides (`LIVE_INTERVAL_MS`). A read that was on its way when
  somebody ticked is thrown away (`unlessTicking` of `apps/web/src/modules/notes/lib/ticks.ts`), or the tick would jump back for a moment. The refetch after a
  tick must not be awaited: the tick would still count as running and its own answer would be thrown away.
- **A shopping list is not a note.** Einkauf is the recipe module's, with its own offline outbox; ticking here needs a
  connection.

## 3. Tests

`packages/shared/test/notes.test.ts`, `packages/shared/test/notes-schemas.test.ts`, `apps/api/test/notes-module.test.ts`,
`apps/api/test/share-links.test.ts`,
`apps/web/src/modules/notes/manifest.test.ts` and the files beside `apps/web/src/modules/notes/lib/`. The links of a module are checked by `apps/web/src/modules/module-contract.test.ts` (every literal target is a route of the module).

## 4. Not built

Private notes (every member sees every note), pictures and formatting, dragging entries into another order, ticking offline, a history of changes (what somebody with the link removes is gone), a link that only shows a note.
