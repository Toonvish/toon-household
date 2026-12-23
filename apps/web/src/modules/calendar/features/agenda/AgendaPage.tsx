/**
 * The agenda (`/calendar`, ADR 0020): the band has the month and a week strip, below it the member chips, the overdue
 * tasks and the days from the selected one on (empty days skipped, the selected one always there). The cars and the next
 * pickups follow, in a rail beside the days from `lg`.
 *
 * ONE occurrence request covers the overdue window and the 14 days (`today - 7` … `today + 13`); the strip and the
 * member chips work on it client side (`matchesMember` is the API's rule), so everything shares one persisted cache
 * entry and works offline.
 */
import { useQuery } from "@tanstack/react-query";
import { addCalendarDays } from "@toon/shared";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState, ErrorState, IconButton, Skeleton } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { CalendarPageHeader, NewEntryLink } from "@/modules/calendar/components/CalendarPageHeader";
import { DayHeading } from "@/modules/calendar/components/DayHeading";
import { MemberFilterChips } from "@/modules/calendar/components/MemberFilterChips";
import { OccurrenceRow } from "@/modules/calendar/components/OccurrenceRow";
import { monthNameOf } from "@/modules/calendar/lib/format";
import { agendaRows, groupByDay, isWaste, matchesMember, overdueTasks } from "@/modules/calendar/lib/group";
import { useCalendarContext, useCars, useOccurrenceToggle } from "@/modules/calendar/lib/hooks";
import { memberMap } from "@/modules/calendar/lib/people";
import { occurrencesQuery } from "@/modules/calendar/lib/queries";
import { CarStatusCard } from "./components/CarStatusCard";
import { NextPickupsCard } from "./components/NextPickupsCard";
import { WeekStrip, weekStart } from "./components/WeekStrip";

/** How far back open tasks count as overdue, and how many days the agenda shows (today included). */
const OVERDUE_DAYS = 7;
const AGENDA_DAYS = 14;

export function AgendaPage() {
  const t = useT();
  const { householdId, userId, today } = useCalendarContext();
  const { canToggle, onToggle } = useOccurrenceToggle(householdId, userId);
  const { activeCars, carNames } = useCars(householdId);
  const [memberId, setMemberId] = useState<string | undefined>(undefined);
  const [picked, setPicked] = useState<string | null>(null);

  const from = addCalendarDays(today, -OVERDUE_DAYS);
  const to = addCalendarDays(today, AGENDA_DAYS - 1);
  // A day picked before midnight may have left the range.
  const selected = picked !== null && picked >= from && picked <= to ? picked : today;
  const query = useQuery(occurrencesQuery(householdId, from, to));

  const allItems = useMemo(() => query.data?.items ?? [], [query.data]);
  const members = useMemo(() => memberMap(query.data?.members ?? []), [query.data]);
  const items = useMemo(() => allItems.filter((item) => matchesMember(item, memberId)), [allItems, memberId]);
  const overdue = selected === today ? overdueTasks(items, today, OVERDUE_DAYS) : [];
  // Tonight's bins are the household's, whoever is selected.
  const tomorrow = addCalendarDays(today, 1);
  const tonight = agendaRows(
    allItems.filter((item) => isWaste(item) && item.date === tomorrow && item.status !== "skipped"),
  );
  const grouped = groupByDay(items, selected, to);
  const days = grouped[0]?.date === selected ? grouped : [{ date: selected, rows: [] }, ...grouped];

  /** The week before or after: its Monday, or today in today's own week. */
  function weekFrom(delta: number): string | null {
    const monday = addCalendarDays(weekStart(selected), delta * 7);
    if (monday > to || addCalendarDays(monday, 6) < from) return null;
    if (monday === weekStart(today)) return today;
    return monday < from ? from : monday;
  }
  const previous = weekFrom(-1);
  const next = weekFrom(1);

  const header = (
    <CalendarPageHeader
      title={monthNameOf(selected)}
      actions={
        <>
          <IconButton
            label={t("calendar.agenda.previousWeek")}
            icon={<ChevronLeft />}
            disabled={previous === null}
            onClick={() => setPicked(previous)}
          />
          <IconButton
            label={t("calendar.agenda.nextWeek")}
            icon={<ChevronRight />}
            disabled={next === null}
            onClick={() => setPicked(next)}
          />
          <NewEntryLink date={selected} />
        </>
      }
    >
      <WeekStrip selected={selected} today={today} from={from} to={to} items={items} onSelect={setPicked} />
    </CalendarPageHeader>
  );

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        <Skeleton lines={6} />
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </div>
    );
  }

  const rowProps = { members, cars: carNames, today, canToggle, onToggle };
  const nothingAhead = selected === today && grouped.length === 0 && tonight.length === 0;

  return (
    <div className="flex flex-col gap-5">
      {header}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section aria-label={t("calendar.nav.overview")} className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <MemberFilterChips members={query.data.members} value={memberId} onChange={setMemberId} />

          {overdue.length > 0 ? (
            <section aria-labelledby="calendar-overdue" className="flex flex-col gap-2.5">
              <h3 id="calendar-overdue" className="px-1 font-display text-display-md font-bold text-danger">
                {t("calendar.agenda.overdue")}
              </h3>
              <ul className="flex flex-col gap-1.5">
                {agendaRows(overdue).map((row) => (
                  <OccurrenceRow key={row.key} row={row} showDate {...rowProps} />
                ))}
              </ul>
            </section>
          ) : null}

          {nothingAhead ? (
            <EmptyState
              icon={<CalendarDays />}
              title={t("calendar.agenda.empty.title")}
              description={t("calendar.agenda.empty.description")}
            />
          ) : (
            days.map((day) => {
              const evening = day.date === today ? tonight : [];
              return (
                <section key={day.date} aria-labelledby={`calendar-day-${day.date}`} className="flex flex-col gap-2.5">
                  <DayHeading id={`calendar-day-${day.date}`} date={day.date} today={today} />
                  {day.rows.length + evening.length === 0 ? (
                    <p className="px-1 text-fg-muted">
                      {t(day.date === today ? "calendar.agenda.today.empty" : "calendar.monthView.dayEmpty")}
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-1.5">
                      {day.rows.map((row) => (
                        <OccurrenceRow key={row.key} row={row} {...rowProps} />
                      ))}
                      {evening.map((row) => (
                        <OccurrenceRow key={`evening:${row.key}`} row={row} evening {...rowProps} />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })
          )}
        </section>

        <aside className="flex min-w-0 flex-col gap-4">
          <CarStatusCard today={today} cars={activeCars} items={allItems} members={members} />
          <NextPickupsCard householdId={householdId} today={today} />
        </aside>
      </div>
    </div>
  );
}
