/**
 * The calendar's block on Heute (ADR 0020): the bins that go out tonight, with one round button that ticks every pickup
 * of tomorrow. Nothing to put out, no block. In the manifest's STATIC import graph: no registry, no shell, no screen.
 */
import { useQuery } from "@tanstack/react-query";
import { addCalendarDays, todayPlanDate } from "@toon/shared";
import { Check } from "lucide-react";
import type { ReactElement } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { useActiveHousehold, useCurrentUser } from "@/lib/session";
import { wasteLabel } from "@/modules/calendar/lib/format";
import { tonightPickups } from "@/modules/calendar/lib/group";
import { useOccurrenceToggle } from "@/modules/calendar/lib/hooks";
import { memberMap } from "@/modules/calendar/lib/people";
import { occurrencesQuery } from "@/modules/calendar/lib/queries";

/** The range Heute's "Demnächst" asks for too, so both read one cache entry. */
const RANGE_DAYS = 7;

export function PutOutBlock(): ReactElement | null {
  const t = useT();
  const { householdId } = useActiveHousehold();
  const user = useCurrentUser();
  const today = todayPlanDate();
  const tomorrow = addCalendarDays(today, 1);
  const query = useQuery({
    ...occurrencesQuery(householdId ?? "", today, addCalendarDays(today, RANGE_DAYS)),
    enabled: householdId !== null,
  });
  const { canToggle, onToggle } = useOccurrenceToggle(householdId ?? "", user.id);

  const items = query.data?.items ?? [];
  const categories = tonightPickups(items, today);
  if (categories.length === 0) return null;

  const pickups = items.filter((o) => o.category !== null && o.date === tomorrow && o.status !== "skipped");
  const done = pickups.every((o) => o.status === "done");
  const label = categories.map((category) => wasteLabel(category)).join(", ");
  const members = memberMap(query.data?.members ?? []);
  const assignees = [...new Set(pickups.flatMap((o) => (o.assigneeId === null ? [] : [o.assigneeId])))];

  function toggle() {
    for (const pickup of pickups) {
      if ((pickup.status === "done") === done) {
        onToggle({ entryId: pickup.entryId, date: pickup.date, status: done ? null : "done" });
      }
    }
  }

  return (
    <section className="flex min-h-43 flex-1 flex-col justify-between gap-3 rounded-block bg-tone p-4.5 text-on-tone">
      <AppLink to="/calendar" className="block">
        <span className="eyebrow block">{t(done ? "calendar.home.done" : "calendar.home.putOut")}</span>
        <span
          className={cn(
            "mt-1 block font-display text-display-lg font-bold break-words hyphens-auto",
            done && "line-through opacity-70",
          )}
        >
          {label}
        </span>
      </AppLink>
      <div className="flex items-end justify-between gap-2">
        <span className="flex -space-x-2 pb-1">
          {assignees.map((id) => (
            <Avatar key={id} name={members.get(id)?.name} colorIndex={members.get(id)?.colorIndex ?? 1} size="sm" />
          ))}
        </span>
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={t(done ? "calendar.common.markOpen" : "calendar.common.markDone", { title: label })}
          disabled={!canToggle}
          onClick={toggle}
          className={cn(
            "-mr-1.5 -mb-1.5 flex size-13 shrink-0 items-center justify-center rounded-full border-[2.5px] border-on-tone transition-colors duration-150 disabled:opacity-55",
            done && "bg-on-tone text-tone",
          )}
        >
          <Check aria-hidden="true" className="size-6.5" strokeWidth={2.6} />
        </button>
      </div>
    </section>
  );
}
