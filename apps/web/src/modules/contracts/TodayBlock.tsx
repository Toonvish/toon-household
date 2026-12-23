/**
 * The contracts module's block on Heute: the next deadline within 30 days, or overdue maintenance. Nothing due, no block. In
 * the manifest's STATIC import graph: no registry, no shell, no screen.
 */
import { useQuery } from "@tanstack/react-query";
import { todayPlanDate } from "@toon/shared";
import type { ReactElement } from "react";
import { cn } from "@/lib/cn";
import { formatDayMonth, formatDaysFrom } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { hasLongWord } from "@/lib/long-word";
import { AppLink } from "@/lib/nav";
import { useActiveHousehold } from "@/lib/session";
import { deadlineLink, soonDeadlines } from "@/modules/contracts/lib/display";
import { contractsOverviewQuery } from "@/modules/contracts/lib/queries";

export function DeadlineBlock(): ReactElement | null {
  const t = useT();
  const { householdId } = useActiveHousehold();
  const { data } = useQuery({ ...contractsOverviewQuery(householdId ?? ""), enabled: householdId !== null });
  const today = todayPlanDate();
  const deadlines = data ? soonDeadlines(data, today) : [];
  const next = deadlines[0];
  if (!next) return null;
  const more = deadlines.length - 1;

  return (
    <AppLink
      // One deadline opens its contract, several open the list of them.
      {...(more > 0 ? { to: "/contracts" } : deadlineLink(next))}
      className="flex min-h-43 flex-1 flex-col justify-between gap-3 rounded-block bg-tone p-4.5 text-on-tone"
    >
      <span className="block">
        <span className="eyebrow block">
          {next.kind === "cancel"
            ? t("contracts.home.cancelBy", { date: formatDayMonth(next.date) })
            : t(`contracts.home.${next.kind}`)}
        </span>
        <span
          className={cn(
            "mt-1 block font-display font-bold break-words hyphens-auto",
            hasLongWord(next.title, 11) ? "text-lg" : "text-display-md",
          )}
        >
          {next.title}
        </span>
      </span>
      <span className="text-sm">
        {formatDaysFrom(next.date, today)}
        {more > 0 ? `, ${t("contracts.home.more", { count: more })}` : null}
      </span>
    </AppLink>
  );
}
