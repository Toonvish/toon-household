/**
 * Cent arithmetic and German amount formatting/parsing (docs/ledger-spec.md
 * §3). All money in this app is a signed integer number of EUR cents. No
 * float, no `parseFloat` on user input, no decimal string ever crosses
 * `@toon/shared`'s boundary as money. `formatCents` is the one exception —
 * display-only, and even `apps/web` wraps its own locale-aware
 * `formatCurrency` around the same `Intl` call rather than parsing a string
 * back out of it.
 */

export { CENTS_PER_EURO, divRoundHalfAwayFromZero, formatCents, parseGermanAmount } from "../../core/money.ts";

/**
 * The non-payer's share of an equally split amount. The payer bears the odd
 * cent, in BOTH sign directions (docs/ledger-spec.md §3.2):
 * `halfForOther(-101)` is `-50`, never `-51`. JS `%` truncates toward zero
 * (it takes the sign of the dividend), which is exactly the rounding this
 * needs. Never `Math.floor(cents / 2)` (floors negatives the wrong way),
 * never `Math.round(cents / 2)` (sign-inconsistent on odd negatives), never
 * `cents >> 1` (silently wrong above 2^31).
 */
export function halfForOther(cents: number): number {
  return (cents - (cents % 2)) / 2;
}

/**
 * The payer's own share — always the complement of {@link halfForOther}, so
 * the two shares reconstruct the total exactly for every `cents`, including
 * negative ones.
 */
export function halfForPayer(cents: number): number {
  return cents - halfForOther(cents);
}
