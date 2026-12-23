import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Info, Search } from "lucide-react";
import { currentPeriod, previousPeriod } from "@toon/shared";
import { ErrorState } from "@/components/ui/ErrorState";
import { IconButton, iconButtonClasses } from "@/components/ui/IconButton";
import { useT } from "@/lib/i18n";
import { AppLink, useAppNavigate } from "@/lib/nav";
import { useSearchParams } from "@/lib/navigation";
import { PageHeader } from "@/modules/finance/components/PageHeader";
import { formatDateTime } from "@/modules/finance/lib/format";
import { categoriesQuery } from "@/modules/finance/lib/queries";
import { useCanMutate, useRequiredHouseholdId } from "@/lib/session";
import { BalanceBand, BalanceDetailsDialog } from "./components/BalanceBand";
import { FixedCostCard } from "./components/FixedCostCard";
import { MonthSummaryCard } from "./components/MonthSummaryCard";
import { RecentTransactionsCard } from "./components/RecentTransactionsCard";
import { SettleDialog } from "./components/SettleDialog";
import { SpendByCategoryCard, type SpendRangeKey } from "./components/SpendByCategoryCard";
import {
  useBalance,
  useHouseholdMembers,
  useOverviewPlan,
  useRecentTransactions,
  useTransactionSummary,
} from "./lib/queries";

function rangeBounds(range: SpendRangeKey): { from?: string; to: string } {
  const now = currentPeriod(Date.now());
  switch (range) {
    case "thisMonth":
      return { from: now, to: now };
    case "lastMonth": {
      const month = previousPeriod(now);
      return { from: month, to: month };
    }
    case "thisYear":
      return { from: `${now.slice(0, 4)}-01`, to: now };
    case "allTime":
      return { to: now };
  }
}

/**
 * `/finance` — the start screen (docs/spec.md §4.3): the balance in the band (the reason anyone opens this app), then
 * this month, what it went on, the fixed-cost plan and the recent list. Two columns from `md` up.
 *
 * `?settle=1` IS the settle dialog's open state: "Ausgleichen", the create sheet's "Ausgleich" and a link all set it,
 * so the back gesture closes the dialog. Where there is nothing to settle, or writes are blocked, the parameter is
 * dropped instead of waiting to open a dialog later.
 */
export function OverviewPage() {
  const t = useT();
  const householdId = useRequiredHouseholdId();
  const navigate = useAppNavigate();
  const search = useSearchParams();
  const { canMutate, reason } = useCanMutate();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [categoryRange, setCategoryRange] = useState<SpendRangeKey>("thisMonth");

  const balance = useBalance(householdId);
  const plan = useOverviewPlan(householdId);
  const members = useHouseholdMembers(householdId);
  const summary = useTransactionSummary(householdId, rangeBounds(categoryRange));
  const categories = useQuery(categoriesQuery(householdId));
  const recent = useRecentTransactions(householdId, 5);

  const otherName = members.other?.displayName ?? "";
  const ownName = members.own?.displayName ?? "";

  const settleRequested = search.settle !== undefined;
  const canSettle = canMutate && balance.data !== undefined && balance.data.viewerBalanceCents !== 0;
  // Decided when the dialog opens, not on every render: a connection that drops for a second must not take a typed amount.
  const [settleOpen, setSettleOpen] = useState(false);
  if (settleRequested !== settleOpen && (!settleRequested || canSettle)) setSettleOpen(settleRequested);
  const settleIsPointless =
    settleRequested && !settleOpen && !canSettle && (balance.data !== undefined || balance.isError);
  useEffect(() => {
    if (settleIsPointless) navigate({ to: "/finance", replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settleIsPointless]);

  if (balance.isError) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader />
        <ErrorState error={balance.error} onRetry={() => void balance.refetch()} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        actions={
          <>
            <AppLink
              to="/finance/transactions"
              aria-label={t("finance.common.search")}
              title={t("finance.common.search")}
              className={iconButtonClasses()}
            >
              <Search aria-hidden="true" />
            </AppLink>
            <IconButton
              label={t("finance.balance.breakdown.title")}
              icon={<Info />}
              disabled={balance.data === undefined}
              onClick={() => setDetailsOpen(true)}
            />
          </>
        }
      >
        <BalanceBand
          balance={members.isLoading ? undefined : balance.data}
          otherName={otherName}
          onSettle={() => navigate({ to: "/finance", search: { settle: "1" } })}
          settleBlockedReason={canMutate ? undefined : (reason ?? "")}
        />
      </PageHeader>

      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <MonthSummaryCard householdId={householdId} />
          <SpendByCategoryCard
            range={categoryRange}
            onRangeChange={setCategoryRange}
            isLoading={summary.isPending}
            isError={summary.isError}
            onRetry={() => void summary.refetch()}
            byCategory={summary.data?.byCategory ?? []}
            categories={categories.data?.items ?? []}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <FixedCostCard householdId={householdId} plan={plan.data} isLoading={plan.isPending} otherName={otherName} />
          <RecentTransactionsCard
            items={recent.data?.items ?? []}
            categories={categories.data?.items ?? []}
            isLoading={recent.isPending}
            isError={recent.isError}
            onRetry={() => void recent.refetch()}
          />
        </div>
      </div>

      {balance.data ? (
        <>
          <p className="text-center text-sm text-fg-subtle">
            {t("finance.balance.asOf", { date: formatDateTime(balance.data.asOf) })}
          </p>
          <BalanceDetailsDialog
            open={detailsOpen}
            onClose={() => setDetailsOpen(false)}
            balance={balance.data}
            otherName={otherName}
          />
          {settleOpen ? (
            <SettleDialog
              onClose={() => navigate({ to: "/finance", replace: true })}
              householdId={householdId}
              balance={balance.data}
              ownName={ownName}
              otherName={otherName}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export default OverviewPage;
