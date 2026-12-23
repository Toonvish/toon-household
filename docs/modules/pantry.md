# Pantry module

**Vorrat**: what is in the freezer, the fridge, the pantry and the cellar, what has to be eaten soon and what is missing. Built
2026-12-23 (ADR 0022, `docs/plans/m11-contracts-notes-pantry.md`). No source repository: every German string is new, admitted by
namespace. Routes and tables: `docs/API.md` "Pantry module".

## 1. What the module owns

- **Shared** (`packages/shared/src/modules/pantry/`): `limits.ts`, `schemas.ts`, `stock.ts` (`pantryQuantityAfter`, `pantryRestock`, `pantrySoon`,
  `pantryExpiryGroups`).
- **API** (`apps/api/src/modules/pantry/`): the service `Pantry`; the manifest has `seedDemo` and no other hook.
- **Web** (`apps/web/src/modules/pantry/`): Vorrat `/pantry` (by place, − and + in the row), Läuft ab `/pantry/expiring`, Nachkaufen
  `/pantry/restock`, one form for a new and a stored item, the block with what to use up first on Heute and the entries in "Demnächst".

## 2. Gotchas

- **What is used up leaves the list, unless it should always be there.** With a `minQuantity` ("Immer da haben") the entry stays
  with 0 and without its dates, and Nachkaufen shows it. `applyStep` on the web repeats the server's rule: change both.
- **A step is applied to what the database holds**, never to an amount the client sends: two phones tap at once. The undo of
  the last step writes the entry again, so a deleted one comes back with a new id.
- **The way to the shopping list is the manifest's `useShoppingTarget`** (`apps/web/src/modules/shopping.ts`). The module never imports
  `modules/recipe`; without that module, or without a list, Nachkaufen shows what is missing and no button.
- **`apps/web/src/modules/shopping.ts` reads the registry**, so only a lazy screen imports it, never the manifest's static graph.
- **Quantities are food, not money**: real numbers with three decimals.

## 3. Tests

`packages/shared/test/pantry.test.ts`, `packages/shared/test/pantry-schemas.test.ts`, `apps/api/test/pantry-module.test.ts`,
`apps/web/src/modules/pantry/manifest.test.ts` and the files beside `apps/web/src/modules/pantry/lib/`. The links of a module are checked by `apps/web/src/modules/module-contract.test.ts` (every literal target is a route of the module).

## 4. Not built

Scanning a barcode, taking a recipe's ingredients out of the stock after cooking, putting ticked shopping into the stock,
reminders on the phone (`docs/open-work.md` X-9).
