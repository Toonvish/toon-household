import type { TransactionResponse } from "@toon/shared";
import { AmountText } from "@/modules/finance/components/AmountText";
import { PeriodLabel } from "@/modules/finance/components/PeriodLabel";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonList } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/lib/i18n";
import { useRunPlan } from "../lib/queries";

/**
 * "Gebuchte Monate" (docs/spec.md §4.6): the plan's own bookings
 * (`origin=fixed_plan`, never adjustments — those get their own audit trail
 * via `plan_period`) plus any period the next catch-up would still book,
 * highlighted with its own "Jetzt buchen".
 */
export function PlanPeriodList({
  householdId,
  bookedTransactions,
  isLoading,
  isError,
  onRetry,
  pendingPeriods,
}: {
  householdId: string;
  bookedTransactions: readonly TransactionResponse[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  pendingPeriods: readonly string[];
}) {
  const t = useT();
  const toast = useToast();
  const runPlan = useRunPlan(householdId);

  async function runNow() {
    try {
      const result = await runPlan.mutateAsync({});
      if (result.bookedPeriods.length > 0)
        toast.success(t("finance.plan.toast.run", { count: result.bookedPeriods.length }));
      else toast.toast({ title: t("finance.plan.toast.nothingToDo") });
    } catch (error) {
      toast.fromError(error);
    }
  }

  return (
    <Card className="flex flex-col gap-2">
      <CardHeader title={t("finance.plan.periods.title")} className="mb-0" />

      {pendingPeriods.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {pendingPeriods.map((period) => (
            <li
              key={period}
              className="flex items-center justify-between gap-3 rounded-control bg-warning-soft py-2 pr-2 pl-4"
            >
              <span className="min-w-0 text-control font-semibold text-warning-soft-fg">
                <PeriodLabel period={period} /> · {t("finance.plan.periods.pending")}
              </span>
              <Button size="sm" className="min-h-11" loading={runPlan.isPending} onClick={() => void runNow()}>
                {t("finance.plan.run")}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      {isLoading ? (
        <SkeletonList count={4} />
      ) : isError ? (
        <ErrorState inline onRetry={onRetry} />
      ) : bookedTransactions.length === 0 && pendingPeriods.length === 0 ? (
        <p className="py-2 text-sm text-fg-muted">{t("finance.plan.periods.empty")}</p>
      ) : bookedTransactions.length > 0 ? (
        <ul className="flex flex-col divide-y divide-line">
          {bookedTransactions.map((transaction) => (
            <li key={transaction.id} className="flex min-h-12 items-center justify-between gap-3">
              <span className="min-w-0 text-item text-fg">
                {transaction.planPeriod ? <PeriodLabel period={transaction.planPeriod} /> : transaction.description}
              </span>
              <AmountText cents={transaction.amountCents} colorNegative={false} className="shrink-0" />
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}
