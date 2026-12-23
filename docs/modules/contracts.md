# Contracts module

**Verträge & Geräte**: what the household pays for regularly and until when each contract can be cancelled, and its appliances
with warranty, maintenance and photos of the papers. Built 2026-12-23 (ADR 0022, `docs/plans/m11-contracts-notes-pantry.md`). No
source repository: every German string is new, admitted by namespace. Routes and tables: `docs/API.md` "Contracts module".

## 1. What the module owns

- **Shared** (`packages/shared/src/modules/contracts/`): `limits.ts`, `schemas.ts` and `terms.ts`, the pure logic: `contractTerm`
  (the state of a contract on a day), `contractDeadlines`, `contractCosts`, `contractWarrantyUntil`, `contractSuggestedEnd`.
- **API** (`apps/api/src/modules/contracts/`): the services `Contracts`, `ContractDevices` and `ContractPhotos`; the manifest has `seedDemo` and
  `uploadReferences`, no other hook.
- **Web** (`apps/web/src/modules/contracts/`): Fristen `/contracts`, Verträge `/contracts/list`, Geräte `/contracts/devices`, a detail and a
  form for each, the block with the next deadline on Heute and the entries in "Demnächst".

## 2. How a term is read

| State | When | Shown as |
| --- | --- | --- |
| `renews` | a `termEnd` and `renewalMonths` above 0 | "kündbar bis …": the term's end minus the notice. Past that day the next term is the question. |
| `ends` | a `termEnd`, `renewalMonths` 0 | "endet am …" |
| `open` | no `termEnd`, or a monthly extension once the first term is over | "jederzeit kündbar", no deadline |
| `cancelled`, `ended` | `endsOn` in the future, or past | "endet am …", then out of the costs and the deadlines |

`termEnd` is stored as entered and never moved: the current term is counted from it, so a contract nobody touched for years
still shows the right date, and a term ending on a 31st stays on the month's last day.

Costs are every contract's price as a year divided by twelve; an ended contract and one without a price count nothing. They
are not finance's fixed costs.

## 3. Gotchas

- **A deadline is computed, never stored.** `contractDeadlines` needs today from the caller; the server never decides it.
- **Overdue maintenance stays in the list until it is done, a finished warranty disappears.** Done moves the next date from
  the day it was done, not from the day it was due.
- **A maintenance route answers the whole device**, so a screen shows one state after every write.
- **A photo's row goes at once, its file with `uploads:gc`** through the manifest's `uploadReferences`. A new column that holds an
  upload must be added there, or the collector deletes the file.
- **"Demnächst" starts today**: what is overdue is on the Fristen page and in the block only.

## 4. Tests

`packages/shared/test/contracts.test.ts`, `packages/shared/test/contracts-schemas.test.ts`, `apps/api/test/contracts-module.test.ts`,
`apps/web/src/modules/contracts/manifest.test.ts` and the files beside `apps/web/src/modules/contracts/lib/`. The links of a module are checked by `apps/web/src/modules/module-contract.test.ts` (every literal target is a route of the module).

## 5. Not built

Reminders on the phone (`docs/open-work.md` X-9), PDF papers (photos only), a booking in finance from a contract.
