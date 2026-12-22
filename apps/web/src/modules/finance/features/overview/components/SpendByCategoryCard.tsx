import { ChevronDown, Ellipsis, type LucideIcon } from "lucide-react";
import type { CategoryResponse, TransactionSummaryResponse } from "@toon/shared";
import { ActionMenu } from "@/components/ui/ActionMenu";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useT, type MessageKey } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { categoryIcon } from "@/modules/finance/lib/category-icons";
import { formatCurrency } from "@/modules/finance/lib/format";

type CategorySpend = TransactionSummaryResponse["byCategory"][number];

export type SpendRangeKey = "thisMonth" | "lastMonth" | "thisYear" | "allTime";

const TOP_N = 6;

const RANGE_LABEL_KEYS = {
  thisMonth: "finance.common.thisMonth",
  lastMonth: "finance.common.lastMonth",
  thisYear: "finance.common.thisYear",
  allTime: "finance.common.allTime",
} as const satisfies Record<SpendRangeKey, MessageKey>;

const RANGES: readonly SpendRangeKey[] = ["thisMonth", "lastMonth", "thisYear", "allTime"];

/**
 * "Wofür": a bar list, not a chart library. The width IS the share, the amount is printed too (docs/spec.md: colour is
 * never the only signal). `OverviewPage` owns the range, which the pill in the heading changes.
 */
export function SpendByCategoryCard({
  range,
  onRangeChange,
  isLoading,
  isError,
  onRetry,
  byCategory,
  categories,
}: {
  range: SpendRangeKey;
  onRangeChange: (range: SpendRangeKey) => void;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  byCategory: readonly CategorySpend[];
  categories: readonly CategoryResponse[];
}) {
  const t = useT();

  const labelBySlug = new Map(categories.map((category) => [category.slug, category.label]));
  const sorted = [...byCategory].filter((entry) => entry.totalCents > 0).sort((a, b) => b.totalCents - a.totalCents);
  const top = sorted.slice(0, TOP_N);
  const restCents = sorted.slice(TOP_N).reduce((sum, entry) => sum + entry.totalCents, 0);
  const maxCents = Math.max(1, ...top.map((entry) => entry.totalCents), restCents);

  return (
    <Card className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 font-display text-display-md font-bold text-fg">{t("finance.overview.whatFor")}</h2>
        <ActionMenu
          title={t("finance.balance.byCategory.title")}
          items={RANGES.map((value) => ({
            label: t(RANGE_LABEL_KEYS[value]),
            current: value === range,
            onSelect: () => onRangeChange(value),
          }))}
          renderTrigger={(trigger) => (
            <button
              type="button"
              {...trigger}
              className="-my-1 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-well pr-3 pl-4 text-sm font-semibold text-fg-body hover:bg-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {t(RANGE_LABEL_KEYS[range])}
              <ChevronDown aria-hidden="true" className="size-4" />
            </button>
          )}
        />
      </div>

      {isLoading ? (
        <Skeleton lines={5} />
      ) : isError ? (
        <ErrorState inline onRetry={onRetry} />
      ) : sorted.length === 0 ? (
        <p className="py-2 text-sm text-fg-muted">{t("finance.balance.byCategory.empty")}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {top.map((entry) => (
            <SpendRow
              key={entry.categoryId ?? "none"}
              icon={categoryIcon(entry.categorySlug)}
              label={
                entry.categorySlug
                  ? (labelBySlug.get(entry.categorySlug) ?? entry.categorySlug)
                  : t("finance.balance.byCategory.none")
              }
              cents={entry.totalCents}
              maxCents={maxCents}
            />
          ))}
          {restCents > 0 ? (
            <SpendRow
              icon={Ellipsis}
              label={t("finance.balance.byCategory.other")}
              cents={restCents}
              maxCents={maxCents}
            />
          ) : null}
        </ul>
      )}

      <AppLink
        to="/finance/categories"
        className="-mb-2 inline-flex min-h-11 items-center self-start text-control font-semibold text-brand-text hover:underline"
      >
        {t("finance.categories.manage")}
      </AppLink>
    </Card>
  );
}

function SpendRow({
  icon: Icon,
  label,
  cents,
  maxCents,
}: {
  icon: LucideIcon;
  label: string;
  cents: number;
  maxCents: number;
}) {
  return (
    <li className="flex min-h-12 items-center gap-3">
      <Icon aria-hidden="true" className="size-5.5 shrink-0 text-tone-soft-fg" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3 text-control font-semibold text-fg">
          <span className="min-w-0 truncate">{label}</span>
          <span className="shrink-0 tabular-nums">{formatCurrency(cents)}</span>
        </div>
        <div aria-hidden="true" className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-tone-bar">
          <div
            className="h-full rounded-full bg-tone"
            style={{ width: `${Math.max(3, Math.round((cents / maxCents) * 100))}%` }}
          />
        </div>
      </div>
    </li>
  );
}
