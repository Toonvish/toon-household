import { ChevronRight } from "lucide-react";
import { AppLink } from "@/lib/nav";
import type { PlanResponse } from "@toon/shared";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency, formatPercent, formatPeriod } from "@/modules/finance/lib/format";
import { useT } from "@/lib/i18n";
import { useRunPlan } from "../lib/queries";

/**
 * The fixed-cost plan at a glance (docs/spec.md §4.1, §4.3), and the way to
 * `/finance/plan`. The clickable area is a real `<Link>`, but the "Jetzt buchen"
 * action sits OUTSIDE it (a `<button>` nested in an `<a>` is invalid HTML and
 * would fire both handlers on tap).
 */
export function FixedCostCard({
  householdId,
  plan,
  isLoading,
  otherName,
}: {
  householdId: string;
  plan: PlanResponse | undefined;
  isLoading: boolean;
  otherName: string;
}) {
  const t = useT();
  const toast = useToast();
  const runPlanMutation = useRunPlan(householdId);

  if (isLoading || !plan) {
    return (
      <Card className="flex flex-col gap-2">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-8 w-40" />
      </Card>
    );
  }

  const pendingCount = plan.pendingPeriods.length;

  async function runNow() {
    try {
      const result = await runPlanMutation.mutateAsync({});
      if (result.bookedPeriods.length > 0) {
        toast.success(t("finance.plan.toast.run", { count: result.bookedPeriods.length }));
      } else {
        toast.toast({ title: t("finance.plan.toast.nothingToDo") });
      }
    } catch (error) {
      toast.fromError(error);
    }
  }

  return (
    <Card padding="none" className="overflow-hidden" interactive>
      <AppLink to="/finance/plan" className="flex items-center gap-3 p-5">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-display-md font-bold text-fg">{t("finance.plan.title")}</h2>
          {plan.plan.enabled && plan.current ? (
            <>
              <p className="mt-2 text-sm text-fg-muted">
                {t("finance.plan.shareOther", { name: otherName })} ·{" "}
                {formatPercent(plan.current.quoteNumerator, plan.current.quoteDenominator)}
              </p>
              <p className="mt-0.5 font-display text-display-xl font-bold tabular-nums text-fg">
                {formatCurrency(plan.current.bookableCents)}
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm text-fg-muted">
              {t(plan.plan.enabled ? "finance.plan.error.incomplete" : "finance.plan.disabledHint")}
            </p>
          )}
          {plan.plan.lastBookedPeriod ? (
            <p className="mt-1 text-sm text-fg-muted">
              {t("finance.plan.lastBooked", { period: formatPeriod(plan.plan.lastBookedPeriod) })}
            </p>
          ) : null}
        </div>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-fg-subtle" />
      </AppLink>

      {pendingCount > 0 ? (
        <div className="m-2 mt-0 flex flex-wrap items-center justify-between gap-2 rounded-control bg-warning-soft py-2 pr-2 pl-4">
          <p className="min-w-0 flex-1 text-sm font-medium text-warning-soft-fg">
            {t("finance.plan.pendingNotice", { count: pendingCount })}
          </p>
          <Button
            size="sm"
            className="min-h-11"
            loading={runPlanMutation.isPending}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              void runNow();
            }}
          >
            {t("finance.plan.run")}
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
