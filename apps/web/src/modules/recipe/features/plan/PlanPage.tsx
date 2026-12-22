/**
 * PlanPage: `/recipe/plan`, the week as seven days, one under the other (a wall of day cards from `lg`).
 *
 * The week is REAL URL STATE (`?week=`), normalised to its Monday by the route's `validateSearch` before this component
 * sees it; the fallback below is defence in depth for a hand-edited URL.
 *
 * Entries arrive as a FLAT list sorted by day and position, so grouping them into the seven days is this screen's job.
 */
import { MailWarning } from "lucide-react";
import { isPlanDate, planWeek, startOfPlanWeek, todayPlanDate, type MealPlanEntry, type PlanDate } from "@toon/shared";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { ErrorState } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useSearchParams } from "@/lib/navigation";
import { useCanMutate, useEmailVerificationBlock, useRequiredHouseholdId, useSession } from "@/lib/session";
import { useAppNavigate } from "@/lib/nav";
import { usePlanWeek } from "./lib/queries";
import { PlanDayCard, PlanWeekSkeleton } from "./components/PlanDayCard";
import { PlanWeekNav } from "./components/PlanWeekNav";

function groupByDay(items: readonly MealPlanEntry[]): Map<PlanDate, MealPlanEntry[]> {
  const byDay = new Map<PlanDate, MealPlanEntry[]>();
  for (const item of items) {
    const bucket = byDay.get(item.plannedOn);
    if (bucket) bucket.push(item);
    else byDay.set(item.plannedOn, [item]);
  }
  return byDay;
}

export default function PlanPage() {
  const t = useT();
  const householdId = useRequiredHouseholdId();
  const { isOnline } = useSession();
  const unverified = useEmailVerificationBlock();
  const navigate = useAppNavigate();
  const search = useSearchParams();

  const week = startOfPlanWeek(search.week !== undefined && isPlanDate(search.week) ? search.week : todayPlanDate());
  const days = planWeek(week);
  const today = todayPlanDate();

  const query = usePlanWeek(householdId, week);
  const items = query.data?.items ?? [];
  const byDay = groupByDay(items);

  // `useCanMutate()` supplies the boolean (online + confirmed address, same gate
  // every other write-gated screen uses); its OWN offline reason is generic
  // ("Offline — Änderungen können nicht gespeichert werden."), so the `title` on
  // a disabled write here is composed separately with `recipe.plan.offlineHint` —
  // the unconfirmed-address reason is unchanged, since that copy is already
  // screen-agnostic ("Bestätige deine E-Mail-Adresse …").
  const { canMutate } = useCanMutate();
  const reason = unverified ?? (isOnline ? undefined : t("recipe.plan.offlineHint"));

  function goToWeek(next: PlanDate) {
    navigate({ to: "/recipe/plan", search: { week: next } });
  }

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader />
      <PlanWeekNav weekStart={week} onNavigate={goToWeek} />

      {/* The shell's banner explains the account; this says that THIS screen's every action is off (a disabled button
          has no tooltip on a touch screen). */}
      {unverified !== undefined ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-card bg-warning-soft p-4 text-sm text-warning-soft-fg"
        >
          <MailWarning aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <p>{unverified}</p>
        </div>
      ) : null}

      {query.isPending ? (
        <PlanWeekSkeleton />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          {items.length === 0 ? (
            <p className="px-1 text-control text-fg-muted">
              {t("recipe.plan.empty.title")} {t("recipe.plan.empty.description")}
            </p>
          ) : null}

          <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-4 lg:gap-3">
            {days.map((day) => {
              const dayEntries = byDay.get(day) ?? [];
              return (
                <PlanDayCard
                  key={day}
                  householdId={householdId}
                  date={day}
                  entries={dayEntries}
                  isToday={day === today}
                  canMutate={canMutate}
                  reason={reason}
                />
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
