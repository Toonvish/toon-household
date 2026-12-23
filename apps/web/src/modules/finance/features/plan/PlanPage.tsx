import { currentPeriod } from "@toon/shared";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingBlock } from "@/components/ui/Spinner";
import { useRequiredHouseholdId } from "@/lib/session";
import { PageHeader } from "@/modules/finance/components/PageHeader";
import { FixedCostItemList } from "./components/FixedCostItemList";
import { IncomeList } from "./components/IncomeList";
import { PlanPeriodList } from "./components/PlanPeriodList";
import { PlanSummary } from "./components/PlanSummary";
import { RecalculateDialog } from "./components/RecalculateDialog";
import { useBookedPeriods, useHouseholdMembers, usePlan } from "./lib/queries";

/**
 * `/finance/plan` — Fixkosten (docs/spec.md §4.6): what the plan books each month, what it is made of, and what it has
 * booked. Two columns from `md` up.
 */
export function PlanPage() {
  const householdId = useRequiredHouseholdId();
  const plan = usePlan(householdId);
  const members = useHouseholdMembers(householdId);
  const booked = useBookedPeriods(householdId, 12);
  const period = currentPeriod(Date.now());

  if (plan.isPending || members.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader />
        <LoadingBlock />
      </div>
    );
  }
  if (plan.isError || !plan.data) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader />
        <ErrorState error={plan.error} onRetry={() => void plan.refetch()} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader />
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <PlanSummary householdId={householdId} plan={plan.data} members={members} />
          <PlanPeriodList
            householdId={householdId}
            bookedTransactions={booked.data?.items ?? []}
            isLoading={booked.isPending}
            isError={booked.isError}
            onRetry={() => void booked.refetch()}
            pendingPeriods={plan.data.pendingPeriods}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <FixedCostItemList householdId={householdId} items={plan.data.items} currentPeriod={period} />
          <IncomeList householdId={householdId} incomes={plan.data.incomes} members={members} currentPeriod={period} />
          <RecalculateDialog householdId={householdId} />
        </div>
      </div>
    </div>
  );
}

export default PlanPage;
