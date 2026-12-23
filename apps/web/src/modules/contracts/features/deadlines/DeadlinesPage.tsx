/** Fristen (`/contracts`): what the contracts cost together, what is due now, and the dates of the next year. */
import { addCalendarDays, contractCosts, contractDeadlines, type ContractDeadline } from "@toon/shared";
import { CalendarClock } from "lucide-react";
import { useId, type ReactNode } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { Badge, EmptyState, ErrorState, ListRow, Skeleton, buttonClasses } from "@/components/ui";
import { formatCurrency, formatDayMonth, formatDayNear, formatDaysFrom, formatShortWeekdayDate } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { NewLink } from "@/modules/contracts/components/Shared";
import {
  DEADLINE_ICONS,
  SOON_DAYS,
  deadlineDetail,
  deadlineLink,
  deadlineTitle,
} from "@/modules/contracts/lib/display";
import { useContracts } from "@/modules/contracts/lib/queries";

export function DeadlinesPage() {
  const t = useT();
  const { today, query } = useContracts();
  const { data } = query;
  const isEmpty = data !== undefined && data.contracts.length === 0 && data.devices.length === 0;

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader actions={<NewLink to="/contracts/list/new" label={t("contracts.form.newTitle")} />} />
      {query.isPending ? (
        <Skeleton lines={6} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : isEmpty ? (
        <EmptyState
          icon={<CalendarClock />}
          title={t("contracts.deadlines.empty.title")}
          description={t("contracts.deadlines.empty.body")}
          action={
            <>
              <AppLink to="/contracts/list/new" className={buttonClasses()}>
                {t("contracts.deadlines.empty.contract")}
              </AppLink>
              <AppLink to="/contracts/devices/new" className={buttonClasses({ variant: "secondary" })}>
                {t("contracts.deadlines.empty.device")}
              </AppLink>
            </>
          }
        />
      ) : (
        <>
          <Costs {...contractCosts(query.data.contracts, today)} />
          <Deadlines deadlines={contractDeadlines(query.data, today)} today={today} />
        </>
      )}
    </div>
  );
}

function Costs({ monthlyCents, yearlyCents }: { monthlyCents: number; yearlyCents: number }) {
  const t = useT();
  if (yearlyCents === 0) return null;
  return (
    <section className="flex flex-col gap-1 rounded-block bg-tone-soft px-5 py-4 text-tone-soft-fg">
      <h2 className="eyebrow">{t("contracts.deadlines.total")}</h2>
      <p className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="font-display text-display-xl font-bold tabular-nums">{formatCurrency(monthlyCents)}</span>
        <span className="text-right text-sm">
          <span className="block">{t("contracts.deadlines.perMonth")}</span>
          <span className="block font-semibold">
            {t("contracts.deadlines.perYear", { amount: formatCurrency(yearlyCents) })}
          </span>
        </span>
      </p>
    </section>
  );
}

function Deadlines({ deadlines, today }: { deadlines: readonly ContractDeadline[]; today: string }) {
  const t = useT();
  if (deadlines.length === 0) return <p className="px-1 text-fg-muted">{t("contracts.deadlines.noneAtAll")}</p>;
  const soon = addCalendarDays(today, SOON_DAYS);
  const year = addCalendarDays(today, 365);
  const now = deadlines.filter(({ date }) => date <= soon);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
      <Group title={t("contracts.deadlines.now")}>
        {now.length === 0 ? (
          <li className="px-1 text-fg-muted">{t("contracts.deadlines.nothingNow")}</li>
        ) : (
          now.map((deadline) => (
            <li key={deadline.id}>
              <ListRow
                icon={DEADLINE_ICONS[deadline.kind]}
                strong
                title={deadlineTitle(deadline)}
                detail={[deadline.kind === "maintenance" ? deadline.of : null, formatShortWeekdayDate(deadline.date)]
                  .filter(Boolean)
                  .join(" · ")}
                right={
                  <Badge variant={deadline.date < today ? "danger" : "warning"}>
                    {formatDaysFrom(deadline.date, today)}
                  </Badge>
                }
                {...deadlineLink(deadline)}
              />
            </li>
          ))
        )}
      </Group>
      <div className="flex flex-col gap-4">
        <LaterGroup
          title={t("contracts.deadlines.year")}
          deadlines={deadlines.filter(({ date }) => date > soon && date <= year)}
          format={formatDayMonth}
        />
        <LaterGroup
          title={t("contracts.deadlines.later")}
          deadlines={deadlines.filter(({ date }) => date > year)}
          format={(date) => formatDayNear(date, today)}
        />
      </div>
    </div>
  );
}

function LaterGroup({
  title,
  deadlines,
  format,
}: {
  title: string;
  deadlines: readonly ContractDeadline[];
  format: (date: string) => string;
}) {
  const t = useT();
  if (deadlines.length === 0) return null;
  return (
    <Group title={title}>
      {deadlines.map((deadline) => (
        <li key={deadline.id}>
          <ListRow
            icon={DEADLINE_ICONS[deadline.kind]}
            title={deadlineTitle(deadline)}
            detail={deadlineDetail(deadline)}
            right={
              <>
                <span className="block font-bold whitespace-nowrap">{format(deadline.date)}</span>
                <span className="block text-sm text-fg-muted">{t(`contracts.deadline.kind.${deadline.kind}`)}</span>
              </>
            }
            {...deadlineLink(deadline)}
          />
        </li>
      ))}
    </Group>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2.5">
      <h2 id={id} className="px-1 font-display text-display-md font-bold">
        {title}
      </h2>
      <ul className="flex flex-col gap-1.5">{children}</ul>
    </section>
  );
}
