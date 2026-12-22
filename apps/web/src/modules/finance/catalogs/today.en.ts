import type { LocaleCatalog } from "@toon/shared";
import type { FinanceTodayCatalog } from "./today.de.ts";

export const financeTodayEn: LocaleCatalog<FinanceTodayCatalog> = {
  "finance.create.transaction": "Transaction",
  "finance.create.settlement": "Settlement",
  "finance.today.owesYou": "{name} owes you",
  "finance.today.youOwe": "You owe {name}",
  "finance.today.settled": "You are even",
  "finance.today.monthSoFar": "{month} so far",
  "finance.today.spent": "{amount} spent",
  "finance.overview.settle": "Settle up",
  "finance.overview.monthMore": "{amount} more than in {month}",
  "finance.overview.monthLess": "{amount} less than in {month}",
  "finance.overview.monthSame": "The same as in {month}",
  "finance.overview.whatFor": "What for",
  "finance.capture.whoPaid": "Who paid?",
  "finance.capture.me": "Me",
  "finance.capture.forWhom": "Who is it for?",
  "finance.capture.split": "Shared",
  "finance.capture.onlyFor": "Only for {name}",
  "finance.capture.afterOwesYou": "After this {name} owes you",
  "finance.capture.afterYouOwe": "After this you owe {name}",
  "finance.capture.afterSettled": "After this you are even",
};
