# 0022: Three modules, `contracts`, `notes` and `pantry`, and one module offering another its shopping list (extends D2, D6, D7, D10, SPEC §2)

Date: 2026-12-23

## Context

The app was redesigned to carry any number of modules (ADR 0020), and the owner asked for three more: contracts and
appliances with their deadlines, shared notes and checklists, and the freezer and pantry. None has a source repository, as
the calendar (ADR 0016). The pantry has one wish the module contract had no answer to: what is missing should go on the
shopping list, which belongs to the recipe module, and a module never imports another module's directory (SPEC §2).

## Decision

1. **`MODULE_IDS` gains `contracts`, `notes` and `pantry`**, in that order after `calendar`. `DEFAULT_ENABLED_MODULES` stays
   `["recipe"]`; none of the three needs a setup, so an owner or admin enables each with one tap. Their tones are violet,
   pink and aqua. The migration is `apps/api/drizzle/0007_contracts_notes_pantry.sql`.
2. **`WebModule.useShoppingTarget`**, a hook in the manifest: at most one module offers a list `{ listName, has, add }`
   (recipe, `apps/web/src/modules/recipe/shopping-target.ts`), and a lazy screen of any module reads it through
   `useShoppingTarget()` of `apps/web/src/modules/shopping.ts`, which finds the manifest in the registry. Where the module is
   off or has no list the answer is `null` and the asking screen shows its content without the action. The API side has no
   such contract: the web adds the lines through the recipe module's own offline outbox.
3. **Writes are online only, the one read of each module is persisted**, as the calendar's. Ticking an entry and the steps
   of − and + are optimistic.
4. **The server never decides today**, as in the calendar: deadlines, terms and "läuft ab" are pure functions of
   `packages/shared` over a date the client passes.
5. **What three modules need is core**: the date arithmetic moved from the calendar to `packages/shared/src/core/dates.ts`, the
   amount parser from finance to `packages/shared/src/core/money.ts`; `apps/web/src/lib/online-write.ts`,
   `apps/web/src/lib/use-draft-form.tsx`, and `FormBar` and `ListRow` in `apps/web/src/components/ui/`.
6. **New German is admitted by namespace** (`NEW_GERMAN_NAMESPACES` in `scripts/i18n-check.ts`): the three modules' web and server
   keys and `common.form.`.

## Consequences

- Six modules, three places in the dock: a household that enables more than three finds the rest on Alle and on Heute. Which
  three get a place is still open (`docs/open-work.md` D-9).
- Heute's "Demnächst" lists contract deadlines, maintenance and food that runs out beside the calendar's days without the
  calendar module knowing them. None of it is sent anywhere: a reminder on the phone is still X-9.
- Contract costs are shown in Verträge only. They are not finance's fixed costs and create no booking.
- `apps/web/src/modules/module-contract.test.ts` checks what a module without special cases promises. A further module of this kind is
  one line there and one in `apps/api/test/support/module-harness.ts`.
- Two people tapping − at the same moment met a defect older than these modules (`docs/open-work.md` O-13). The database client's
  write transactions now take turns (`WriteTurns` in `apps/api/src/db/sqlite.ts`), for every module.
