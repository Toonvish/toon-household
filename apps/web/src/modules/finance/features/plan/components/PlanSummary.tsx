import { useState } from "react";
import type { PlanResponse } from "@toon/shared";
import { Card, CardHeader } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency, formatDateTime, formatPercent } from "@/modules/finance/lib/format";
import { useT } from "@/lib/i18n";
import { useCurrentUser } from "@/lib/session";
import type { HouseholdMembers } from "../lib/queries";
import { useUpdatePlan } from "../lib/queries";

/**
 * The plan's headline (docs/spec.md §4.6): the booked share (big), the
 * payer's complement and their derivation — costs, income, quote; then the
 * live switch, who fronts the costs and from when. `current` is `null`
 * exactly when the plan is `plan_incomplete` for this period.
 */
export function PlanSummary({
  householdId,
  plan,
  members,
}: {
  householdId: string;
  plan: PlanResponse;
  members: HouseholdMembers;
}) {
  const t = useT();
  const toast = useToast();
  const currentUser = useCurrentUser();
  const updatePlan = useUpdatePlan(householdId);
  const [startPeriodInput, setStartPeriodInput] = useState(plan.plan.startPeriod);

  const nameOf = (userId: string): string =>
    members.items.find((member) => member.userId === userId)?.displayName ?? "";
  const payerName = nameOf(plan.plan.payerId);
  const beneficiary = members.items.find((member) => member.userId !== plan.plan.payerId) ?? null;
  const beneficiaryName = beneficiary?.displayName ?? "";

  const current = plan.current;
  const otherShare = current?.shares.find((share) => share.personId !== plan.plan.payerId) ?? null;
  const payerShare = current?.shares.find((share) => share.personId === plan.plan.payerId) ?? null;
  const payerIsViewer = plan.plan.payerId === currentUser.id;

  return (
    <Card className="flex flex-col gap-4">
      <CardHeader
        title={t("finance.plan.title")}
        description={beneficiaryName ? t("finance.plan.description", { name: beneficiaryName }) : undefined}
        className="mb-0"
      />

      {current ? (
        <div className="flex flex-col gap-3">
          <div className="min-w-0 rounded-card bg-tone-soft px-5 py-4 text-tone-soft-fg">
            <p className="text-control font-semibold">{t("finance.plan.shareOther", { name: beneficiaryName })}</p>
            <p className="mt-1 font-display text-display-3xl font-bold tabular-nums">
              {formatCurrency(otherShare?.shareCents ?? current.bookableCents)}
            </p>
            <p className="mt-2 text-sm">
              {payerIsViewer ? t("finance.plan.sharePayerYou") : t("finance.plan.sharePayer", { name: payerName })}{" "}
              <strong className="font-bold tabular-nums">{formatCurrency(payerShare?.shareCents ?? 0)}</strong>
            </p>
          </div>

          <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 text-control">
            <dt className="text-fg-muted">{t("finance.plan.costTotal")}</dt>
            <dd className="text-right font-semibold tabular-nums text-fg">{formatCurrency(current.costTotalCents)}</dd>
            <dt className="text-fg-muted">{t("finance.plan.incomeTotal")}</dt>
            <dd className="text-right font-semibold tabular-nums text-fg">
              {formatCurrency(current.incomeTotalCents)}
            </dd>
            <dt className="text-fg-muted">{t("finance.plan.quote")}</dt>
            <dd className="text-right font-semibold tabular-nums text-fg">
              {formatPercent(current.quoteNumerator, current.quoteDenominator)}
            </dd>
          </dl>
        </div>
      ) : plan.plan.enabled ? (
        <ErrorState inline description={t("finance.plan.error.incomplete")} />
      ) : null}

      <Switch
        checked={plan.plan.enabled}
        onChange={(checked) => updatePlan.mutate({ enabled: checked }, { onError: (error) => toast.fromError(error) })}
        label={t("finance.plan.enabled")}
      />
      {!plan.plan.enabled ? <p className="text-sm text-fg-muted">{t("finance.plan.disabledHint")}</p> : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
        <Select
          label={t("finance.plan.payer")}
          value={plan.plan.payerId}
          options={members.items.map((member) => ({ value: member.userId, label: member.displayName }))}
          onChange={(event) =>
            updatePlan.mutate({ payerId: event.currentTarget.value }, { onError: (error) => toast.fromError(error) })
          }
        />
        <Input
          label={t("finance.plan.startPeriod")}
          type="month"
          value={startPeriodInput}
          onChange={(event) => setStartPeriodInput(event.currentTarget.value)}
          onBlur={() => {
            if (startPeriodInput && startPeriodInput !== plan.plan.startPeriod) {
              updatePlan.mutate({ startPeriod: startPeriodInput }, { onError: (error) => toast.fromError(error) });
            }
          }}
        />
      </div>

      {plan.pendingPeriods.length > 0 ? (
        <p className="text-sm text-fg-muted">
          {t("finance.plan.pendingNotice", { count: plan.pendingPeriods.length })}
        </p>
      ) : null}

      {plan.lastRun ? (
        <p className="text-sm text-fg-subtle">
          {t("finance.plan.lastRun", { date: formatDateTime(plan.lastRun.finishedAt) })} —{" "}
          {t("finance.plan.lastRunResult", {
            booked: plan.lastRun.periodsBooked,
            skipped: plan.lastRun.periodsSkipped,
          })}
        </p>
      ) : null}
    </Card>
  );
}
