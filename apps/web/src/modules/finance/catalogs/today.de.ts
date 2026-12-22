import type { NamespaceCatalog } from "@toon/shared";

/** New German of the redesign (ADR 0020): the Home block, the create sheet, the screens' short labels. */
export const financeTodayDe = {
  "finance.create.transaction": "Buchung",
  "finance.create.settlement": "Ausgleich",
  "finance.today.owesYou": "{name} schuldet dir",
  "finance.today.youOwe": "Du schuldest {name}",
  "finance.today.settled": "Ihr seid quitt",
  "finance.today.monthSoFar": "{month} bisher",
  "finance.today.spent": "{amount} ausgegeben",
  "finance.overview.settle": "Ausgleichen",
  "finance.overview.monthMore": "{amount} mehr als im {month}",
  "finance.overview.monthLess": "{amount} weniger als im {month}",
  "finance.overview.monthSame": "Genauso viel wie im {month}",
  "finance.overview.whatFor": "Wofür",
  "finance.capture.whoPaid": "Wer hat bezahlt?",
  "finance.capture.me": "Ich",
  "finance.capture.forWhom": "Für wen?",
  "finance.capture.split": "Geteilt",
  "finance.capture.onlyFor": "Nur für {name}",
  "finance.capture.afterOwesYou": "Danach schuldet {name} dir",
  "finance.capture.afterYouOwe": "Danach schuldest du {name}",
  "finance.capture.afterSettled": "Danach seid ihr quitt",
} as const satisfies NamespaceCatalog<"finance">;

export type FinanceTodayCatalog = typeof financeTodayDe;
