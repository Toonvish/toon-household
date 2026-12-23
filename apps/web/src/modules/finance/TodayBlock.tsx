/**
 * The finance module's block on Heute (ADR 0020): what the viewer owes or is owed and this month's spending. A household
 * member without a slot (D3) has no ledger, so there is no block. The balance is the viewer projection
 * (`viewerBalanceCents`), never a raw sign. In the manifest's STATIC import graph: no registry, no shell, no screen.
 */
import { useQuery } from "@tanstack/react-query";
import { currentPeriod } from "@toon/shared";
import type { ReactElement } from "react";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { formatCurrency, formatPeriodMonth } from "@/modules/finance/lib/format";
import { useViewerBalance } from "@/modules/finance/lib/viewer-balance";
import { transactionSummaryQuery } from "@/modules/finance/lib/queries";

export function BalanceBlock(): ReactElement | null {
  const t = useT();
  const { householdId, isParticipant, otherName, cents, isPending } = useViewerBalance();
  const period = currentPeriod(Date.now());
  const summary = useQuery({
    ...transactionSummaryQuery(householdId, { from: period, to: period }),
    enabled: isParticipant,
  });
  if (!isParticipant && !isPending) return null;

  return (
    <AppLink
      to="/finance"
      className="flex min-h-43 flex-1 flex-col justify-between gap-4 rounded-block bg-tone p-4.5 text-on-tone transition-transform duration-150 active:scale-[0.99]"
    >
      <span>
        <span className="eyebrow block break-words">
          {cents === undefined
            ? "\u00a0"
            : cents === 0
              ? t("finance.today.settled")
              : t(cents > 0 ? "finance.today.owesYou" : "finance.today.youOwe", { name: otherName })}
        </span>
        <span className="mt-1 block font-display text-display-md font-bold break-words tabular-nums sm:text-display-lg lg:text-display-2xl">
          {cents === undefined ? "\u00a0" : formatCurrency(Math.abs(cents))}
        </span>
      </span>
      {summary.data ? (
        <span className="text-sm">
          <span className="block">{t("finance.today.monthSoFar", { month: formatPeriodMonth(period) })}</span>
          <span className="block font-semibold tabular-nums">
            {t("finance.today.spent", { amount: formatCurrency(summary.data.totalExpenseCents) })}
          </span>
        </span>
      ) : null}
    </AppLink>
  );
}
