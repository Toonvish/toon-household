/** The plan's own line under the header band: which week this is, and the way to the next and the previous one. */
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addPlanDays, shiftPlanWeek, startOfPlanWeek, todayPlanDate, type PlanDate } from "@toon/shared";
import { Button, IconButton } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { formatPlanDateRange } from "@/modules/recipe/lib/format";

export interface PlanWeekNavProps {
  /** The Monday of the week on screen. */
  weekStart: PlanDate;
  onNavigate: (weekStart: PlanDate) => void;
}

export function PlanWeekNav({ weekStart, onNavigate }: PlanWeekNavProps) {
  const t = useT();
  const currentWeek = startOfPlanWeek(todayPlanDate());

  return (
    <div className="flex min-h-11 items-center gap-1">
      <h2 className="min-w-0 flex-1 pl-1 text-lg font-bold lg:text-xl" aria-live="polite">
        {formatPlanDateRange(weekStart, addPlanDays(weekStart, 6))}
      </h2>
      {weekStart === currentWeek ? null : (
        <Button variant="secondary" size="sm" className="min-h-11" onClick={() => onNavigate(currentWeek)}>
          {t("recipe.plan.thisWeek")}
        </Button>
      )}
      <IconButton
        label={t("recipe.plan.prevWeek")}
        icon={<ChevronLeft />}
        onClick={() => onNavigate(shiftPlanWeek(weekStart, -1))}
      />
      <IconButton
        label={t("recipe.plan.nextWeek")}
        icon={<ChevronRight />}
        onClick={() => onNavigate(shiftPlanWeek(weekStart, 1))}
      />
    </div>
  );
}
