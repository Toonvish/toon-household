import { currentPeriod, previousPeriod } from "@toon/shared";
import type { TransactionSummaryResponse } from "@toon/shared";
import { cn } from "@/lib/cn";
import { Card, CardHeader } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatCurrency, formatPeriodMonth } from "@/modules/finance/lib/format";
import { useLocale, useT } from "@/lib/i18n";
import { useTransactionCount, useTransactionSummary } from "../lib/queries";

type MonthSpend = TransactionSummaryResponse["byMonth"][number];

const TREND_MONTHS = 6;

function monthShortLabel(period: string, locale: "de" | "en"): string {
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  if (!match) return period;
  const [, year, month] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, 1));
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", { month: "short" }).format(date);
}

/**
 * "Was ist diesen Monat aufgelaufen" (docs/spec.md §4.3): the current calendar month's total, how it compares with the
 * month before, the number of bookings, and the last six months as bars with their whole euros on top. Settlements
 * never appear here (`totalExpenseCents` already excludes them, `ledger-spec.md §2.3`).
 */
export function MonthSummaryCard({ householdId }: { householdId: string }) {
  const t = useT();
  const locale = useLocale();

  // `currentPeriod` from @toon/shared, NOT the device's calendar: it resolves
  // the month in Europe/Berlin, which is the boundary the server books and
  // every other screen (`OverviewPage`, `PlanPage`) reads. Deriving it from
  // `new Date()` puts this card a month off from the balance and the plan for
  // any viewer whose browser is in another timezone, around every month-end.
  const period = currentPeriod(Date.now());
  let from = period;
  for (let i = 1; i < TREND_MONTHS; i += 1) from = previousPeriod(from);

  const summary = useTransactionSummary(householdId, { from, to: period });
  const count = useTransactionCount(householdId, { from: period, to: period });
  const title = formatPeriodMonth(period);

  if (summary.isPending || summary.isError) {
    return (
      <Card>
        <CardHeader title={title} />
        {summary.isError ? (
          <ErrorState inline error={summary.error} onRetry={() => void summary.refetch()} />
        ) : (
          <Skeleton lines={2} />
        )}
      </Card>
    );
  }

  const byMonth = summary.data.byMonth;
  const byPeriod = new Map<string, MonthSpend>(byMonth.map((entry) => [entry.period, entry]));
  const thisMonth = byPeriod.get(period)?.totalCents ?? 0;
  const lastPeriod = previousPeriod(period);
  const delta = thisMonth - (byPeriod.get(lastPeriod)?.totalCents ?? 0);
  const maxCents = Math.max(1, ...byMonth.map((entry) => entry.totalCents));
  const comparison = {
    amount: formatCurrency(Math.abs(delta)),
    month: formatPeriodMonth(lastPeriod),
  };

  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-display text-display-md font-bold text-fg">{title}</h2>
        <p className="font-display text-display-md font-bold tabular-nums text-fg">{formatCurrency(thisMonth)}</p>
      </div>
      <p className="mt-0.5 text-sm text-fg-muted">
        {delta === 0
          ? t("finance.overview.monthSame", { month: comparison.month })
          : t(delta > 0 ? "finance.overview.monthMore" : "finance.overview.monthLess", comparison)}
        {count.data ? <> · {t("finance.balance.month.count", { count: count.data.total })}</> : null}
      </p>

      {byMonth.length > 1 ? (
        <ul className="mt-4 flex gap-2">
          {byMonth.map((entry) => {
            const isCurrent = entry.period === period;
            const label = monthShortLabel(entry.period, locale);
            return (
              <li
                key={entry.period}
                className={cn(
                  "flex min-w-0 flex-1 flex-col items-center gap-1.5 text-xs tabular-nums",
                  isCurrent ? "font-bold text-fg" : "font-medium text-fg-muted",
                )}
                aria-label={`${label}: ${formatCurrency(entry.totalCents)}`}
              >
                <div className="flex h-28 w-full flex-col items-center justify-end gap-1.5">
                  <span aria-hidden="true">{Math.round(entry.totalCents / 100)}</span>
                  <div
                    className={cn("w-full max-w-16 rounded-lg", isCurrent ? "bg-tone" : "bg-tone-bar")}
                    // The bar's share of the 5.5rem left under its value.
                    style={{ height: `${(Math.max(0.06, entry.totalCents / maxCents) * 5.5).toFixed(2)}rem` }}
                  />
                </div>
                <span aria-hidden="true">{label}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </Card>
  );
}
