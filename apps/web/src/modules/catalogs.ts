/**
 * The module catalog registry for the web i18n layer (SPEC D10, §2 `catalogs`).
 *
 * It imports ONLY each module's `catalogs/*.ts` files — never a module's `index.ts`
 * manifest, which imports routes and screens that import `@/lib/i18n` again (plan §1
 * decision 6: the circular-import guard).
 *
 * BOTH OBJECTS MUST STAY LITERAL-TYPED. `lib/i18n/catalogs/index.ts` spreads them into
 * the merged catalog whose `keyof` is `MessageKey`; an annotation such as
 * a string-keyed record type, an unprefixed `NamespaceCatalog`, a `Partial` or any other
 * index-signature type widens `MessageKey` to `string`, and every `t()` typo compiles.
 * No type annotation, ever — let inference keep the literal keys.
 *
 * `./recipe/catalogs/index.ts` spreads the module's six namespace files (`recipe.*`) and
 * `./finance/catalogs/index.ts` the finance ones (`finance.*`) and `./calendar/catalogs/index.ts` the calendar
 * ones (`calendar.*`), each as one more spread of the literal objects. The three modules of ADR 0022 have one file per
 * locale.
 */
import { calendarDe, calendarEn } from "./calendar/catalogs/index.ts";
import { contractsDe } from "./contracts/catalogs/de.ts";
import { contractsEn } from "./contracts/catalogs/en.ts";
import { financeDe, financeEn } from "./finance/catalogs/index.ts";
import { notesDe } from "./notes/catalogs/de.ts";
import { notesEn } from "./notes/catalogs/en.ts";
import { pantryDe } from "./pantry/catalogs/de.ts";
import { pantryEn } from "./pantry/catalogs/en.ts";
import { recipeDe, recipeEn } from "./recipe/catalogs/index.ts";

export const MODULE_CATALOGS_DE = {
  ...recipeDe,
  ...financeDe,
  ...calendarDe,
  ...contractsDe,
  ...notesDe,
  ...pantryDe,
} as const;
export const MODULE_CATALOGS_EN = {
  ...recipeEn,
  ...financeEn,
  ...calendarEn,
  ...contractsEn,
  ...notesEn,
  ...pantryEn,
} as const;
