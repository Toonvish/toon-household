import type { CalendarOccurrence } from "@toon/shared";
import { Car, Check, Repeat } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { entryTitle, formatShortDate, wasteListLabel } from "@/modules/calendar/lib/format";
import type { AgendaRow } from "@/modules/calendar/lib/group";
import { memberName, occurrencePeople, type MemberMap } from "@/modules/calendar/lib/people";
import type { OccurrenceStatusChange } from "@/modules/calendar/lib/queries";
import { PersonStack } from "./PersonStack";
import { WasteIcon } from "./WasteIcon";

/**
 * One entry as a row card, in the agenda, the month's day list and the open tasks (ADR 0020): the time, the title (a
 * link that covers the whole card) with who, which car and where below it, then the people's avatars or, for a task and
 * a pickup, the round check. A day's waste pickups arrive as ONE merged row whose check ticks all of them. Colour is
 * never the only signal: names and labels are always written.
 */
export interface OccurrenceRowProps {
  row: AgendaRow;
  members: MemberMap;
  /** Car names by resource id. */
  cars?: ReadonlyMap<string, string> | undefined;
  today: string;
  /** Show the date in the time column (the overdue list, where rows of several days meet). */
  showDate?: boolean;
  /** Pickups of the next day shown as tonight's errand: "Abend", "Biotonne rausstellen". */
  evening?: boolean;
  /** Writes allowed now (online, confirmed address); a disabled check keeps the state visible. */
  canToggle: boolean;
  onToggle: (change: OccurrenceStatusChange) => void;
}

export function OccurrenceRow({ row, ...props }: OccurrenceRowProps) {
  return row.type === "waste" ? (
    <WasteRow occurrences={row.occurrences} {...props} />
  ) : (
    <SingleRow occurrence={row.occurrence} {...props} />
  );
}

function SingleRow({
  occurrence,
  members,
  cars,
  today,
  showDate = false,
  canToggle,
  onToggle,
}: { occurrence: CalendarOccurrence } & Omit<OccurrenceRowProps, "row">) {
  const t = useT();
  const title = entryTitle(occurrence);
  const people = occurrencePeople(occurrence);
  const done = occurrence.status === "done";
  const skipped = occurrence.status === "skipped";
  const car = occurrence.resourceId !== null ? cars?.get(occurrence.resourceId) : undefined;
  const meta: string[] = [];
  if (car !== undefined) meta.push(car);
  if (people.length > 0) meta.push(people.map((id) => memberName(members, id)).join(", "));
  else if (occurrence.kind === "event") meta.push(t("calendar.common.everybody"));
  if (occurrence.location !== null && occurrence.location.length > 0) meta.push(occurrence.location);
  if (done && occurrence.doneBy !== null && occurrence.doneBy !== occurrence.assigneeId) {
    meta.push(t("calendar.common.doneBy", { name: memberName(members, occurrence.doneBy) }));
  }

  return (
    <RowCard
      time={<OccurrenceTime occurrence={occurrence} today={today} showDate={showDate} />}
      icon={occurrence.kind === "car" ? <Car aria-hidden="true" className="size-5 shrink-0" /> : null}
      occurrence={occurrence}
      title={title}
      struck={done || skipped}
      marks={
        <>
          {occurrence.recurring ? (
            <span className={FIRST_LINE}>
              <Repeat aria-label={t("calendar.common.recurring")} className="size-3.5 shrink-0 text-fg-muted" />
            </span>
          ) : null}
          {skipped ? (
            <span className={FIRST_LINE}>
              <Badge size="sm" variant="neutral">
                {t("calendar.common.status.skipped")}
              </Badge>
            </span>
          ) : null}
        </>
      }
      detail={meta.join(" · ")}
    >
      {occurrence.kind === "task" ? (
        <TaskCheckbox
          checked={done}
          disabled={!canToggle || skipped}
          label={done ? t("calendar.common.markOpen", { title }) : t("calendar.common.markDone", { title })}
          onChange={() =>
            onToggle({ entryId: occurrence.entryId, date: occurrence.date, status: done ? null : "done" })
          }
        />
      ) : (
        <PersonStack ids={people} members={members} />
      )}
    </RowCard>
  );
}

function WasteRow({
  occurrences,
  members,
  today,
  showDate = false,
  evening = false,
  canToggle,
  onToggle,
}: { occurrences: ReadonlyArray<CalendarOccurrence> } & Omit<OccurrenceRowProps, "row">) {
  const t = useT();
  const first = occurrences[0];
  if (first === undefined) return null;
  const active = occurrences.filter((occurrence) => occurrence.status !== "skipped");
  const done = active.length > 0 && active.every((occurrence) => occurrence.status === "done");
  const label = wasteListLabel(
    occurrences.flatMap((occurrence) =>
      occurrence.category === null ? [] : [{ category: occurrence.category, detail: occurrence.categoryDetail }],
    ),
  );
  const assignees = [
    ...new Set(occurrences.flatMap((occurrence) => (occurrence.assigneeId === null ? [] : [occurrence.assigneeId]))),
  ];
  const title = evening ? t("calendar.agenda.putOut", { waste: label }) : label;

  function toggle() {
    for (const occurrence of active) {
      const next = done ? null : "done";
      if ((occurrence.status === "done") !== (next === "done")) {
        onToggle({ entryId: occurrence.entryId, date: occurrence.date, status: next });
      }
    }
  }

  return (
    <RowCard
      time={
        evening ? t("calendar.agenda.evening") : <OccurrenceTime occurrence={first} today={today} showDate={showDate} />
      }
      icon={occurrences.map((occurrence) =>
        occurrence.category === null ? null : <WasteIcon key={occurrence.id} category={occurrence.category} />,
      )}
      occurrence={first}
      title={title}
      struck={done}
      detail={[
        evening ? t("calendar.agenda.pickupTomorrow") : t("calendar.agenda.pickup"),
        assignees.map((id) => memberName(members, id)).join(", "),
      ]
        .filter((part) => part.length > 0)
        .join(" · ")}
    >
      <TaskCheckbox
        checked={done}
        disabled={!canToggle || active.length === 0}
        label={done ? t("calendar.common.markOpen", { title }) : t("calendar.common.markDone", { title })}
        onChange={toggle}
      />
    </RowCard>
  );
}

/** The marks before and after the title sit on its FIRST line (`h-lh`), so a title that wraps still reads as one item. */
const FIRST_LINE = "flex h-lh shrink-0 items-center gap-1";

/** The card itself: time | icon, title and detail | trailing control. */
function RowCard({
  time,
  icon,
  occurrence,
  title,
  struck,
  marks,
  detail,
  children,
}: {
  time: ReactNode;
  icon: ReactNode;
  occurrence: CalendarOccurrence;
  title: string;
  struck: boolean;
  marks?: ReactNode;
  detail: string;
  children: ReactNode;
}) {
  return (
    <li className="relative flex min-h-17 min-w-0 items-center gap-3 rounded-card tile py-2.5 pr-3 pl-4">
      <span className="w-17 shrink-0 text-sm leading-snug font-semibold tabular-nums">{time}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 items-start gap-2">
          {icon ? <span className={FIRST_LINE}>{icon}</span> : null}
          <AppLink
            to="/calendar/entries/$entryId"
            params={{ entryId: occurrence.entryId }}
            search={{ date: occurrence.date }}
            className={cn(
              "min-w-0 font-semibold break-words hyphens-auto after:absolute after:inset-0 after:rounded-card",
              struck && "text-fg-muted line-through",
            )}
          >
            {title}
          </AppLink>
          {marks}
        </div>
        {detail.length > 0 ? <p className="text-sm break-words text-fg-muted">{detail}</p> : null}
      </div>
      {children}
    </li>
  );
}

function OccurrenceTime({
  occurrence,
  today,
  showDate,
}: {
  occurrence: CalendarOccurrence;
  today: string;
  showDate: boolean;
}) {
  const t = useT();
  return (
    <>
      {showDate ? <span className="block">{formatShortDate(occurrence.date, today)}</span> : null}
      {occurrence.allDay || occurrence.startTime === null ? (
        <span className="block font-normal text-fg-muted">{t("calendar.common.allDay")}</span>
      ) : (
        <>
          <span className="block">{occurrence.startTime}</span>
          {occurrence.endTime !== null ? <span className="block">{occurrence.endTime}</span> : null}
        </>
      )}
    </>
  );
}

/** The round check of a task or pickup: `role="checkbox"`, a 44 px target above the card's link. */
export function TaskCheckbox({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        "relative flex size-11 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-150",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-55",
        checked ? "border-brand bg-brand text-brand-fg" : "border-brand-text text-transparent",
      )}
    >
      <Check aria-hidden="true" className="size-5.5" strokeWidth={2.8} />
    </button>
  );
}
