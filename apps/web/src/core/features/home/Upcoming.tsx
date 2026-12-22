import { useQueries } from "@tanstack/react-query";
import { addPlanDays } from "@toon/shared";
import { useId } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDayOfMonth, formatWeekdayShort } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { useActiveHousehold } from "@/lib/session";
import { mergeDayItems, type DayItem } from "@/modules/day-items";
import type { ModuleTone, WebModule } from "@/modules/types";

/** Today and the seven days after it. */
const RANGE_DAYS = 7;
/** The list stays a glance; the modules have the rest. */
const MAX_ITEMS = 8;

/** "Demnächst" on Heute: the enabled modules' day items in one list, each with its module's colour. */
export function Upcoming({ modules, today }: { modules: readonly WebModule[]; today: string }) {
  const t = useT();
  const headingId = useId();
  const { householdId } = useActiveHousehold();
  const sources = modules.flatMap((module) =>
    module.dayItems ? [{ tone: module.tone, dayItems: module.dayItems }] : [],
  );
  const range = { householdId: householdId ?? "", from: today, to: addPlanDays(today, RANGE_DAYS) };
  const results = useQueries({
    queries: sources.map((source) => ({ ...source.dayItems(range), enabled: householdId !== null })),
  });
  if (sources.length === 0) return null;

  const items = mergeDayItems(
    results.map((result, index) => (result.data ?? []).map((item) => ({ ...item, tone: sources[index]!.tone }))),
  ).slice(0, MAX_ITEMS);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1 pt-3 lg:rounded-block lg:bg-surface lg:p-5">
      <h2 id={headingId} className="font-display text-display-md font-bold">
        {t("home.upcoming.title")}
      </h2>
      {items.length > 0 ? (
        <ul className="flex flex-col">
          {items.map((item, index) => (
            <UpcomingRow key={item.id} item={item} today={today} showDay={items[index - 1]?.date !== item.date} />
          ))}
        </ul>
      ) : results.some((result) => result.isPending && result.fetchStatus !== "idle") ? (
        <div className="flex flex-col gap-3 py-2">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-4/5" />
        </div>
      ) : (
        <p className="py-2 text-fg-muted">{t("home.upcoming.empty")}</p>
      )}
    </section>
  );
}

function UpcomingRow({
  item,
  today,
  showDay,
}: {
  item: DayItem & { tone: ModuleTone };
  today: string;
  showDay: boolean;
}) {
  const t = useT();
  return (
    <li data-tone={item.tone}>
      <AppLink
        to={item.to}
        params={item.params}
        search={item.search}
        className="flex min-h-16 items-center gap-3 py-1.5"
      >
        <span className={showDay ? "w-10 shrink-0 text-center" : "sr-only"}>
          <span className="block text-sm text-fg-muted">
            {item.date === today ? t("home.upcoming.today") : formatWeekdayShort(item.date)}
          </span>
          <span className="block text-lg leading-tight font-bold tabular-nums">{formatDayOfMonth(item.date)}</span>
        </span>
        {showDay ? null : <span aria-hidden="true" className="w-10 shrink-0" />}
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-control bg-tone text-on-tone"
        >
          <item.icon className="size-5.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-semibold break-words">{item.title}</span>
          {item.detail ? <span className="block truncate text-sm text-fg-muted">{item.detail}</span> : null}
        </span>
      </AppLink>
    </li>
  );
}
