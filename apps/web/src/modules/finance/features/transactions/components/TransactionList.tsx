/**
 * The transaction list body (docs/spec.md §4.4): grouped by day, "Mehr
 * laden" pagination (never infinite scroll — a list someone is hunting a
 * date in must not move under their finger), and the two distinct empty
 * states (`finance.transactions.empty.*` vs `finance.transactions.emptyFiltered.*`).
 *
 * A day is ONE card: a quiet heading (weekday, date and the day's sum) over
 * flat rows, so no row repeats the date. The heading earns its line by carrying the day's TOTAL — the number people
 * actually scan a ledger for (toon-finance 00ea694).
 *
 * The total is the plain sum of `amountCents`, settlements included (see
 * `groupByDay`): "what moved on this day", not "what we consumed". It renders
 * through `AmountText`, never a hand-built sign.
 */
import { useEffect, useMemo, useState } from "react";
import { List } from "lucide-react";
import type { TransactionListQuery, TransactionResponse } from "@toon/shared";
import { AmountText } from "@/modules/finance/components/AmountText";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonList } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";
import type { ActionMenuItem } from "@/components/ui/ActionMenu";
import { useT } from "@/lib/i18n";
import { formatDayHeading } from "@/modules/finance/lib/format";
import { useTransactions } from "../lib/queries";
import { groupByDay } from "../lib/group-by-day";
import { TransactionRow } from "./TransactionRow";

const PAGE_SIZE = 50;

export interface TransactionListProps {
  householdId: string;
  viewerId: string;
  query: Partial<TransactionListQuery>;
  /** `categoryId -> resolved label`, built once by the page from the categories query. */
  categoryLabelById: Record<string, string>;
  onOpen: (transaction: TransactionResponse) => void;
  /** `undefined`/empty array -> no `ActionMenu` on that row (generated rows never get one either way). */
  rowActions?: (transaction: TransactionResponse) => ActionMenuItem[];
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  onCreateFirst: () => void;
}

export function TransactionList({
  householdId,
  viewerId,
  query,
  categoryLabelById,
  onOpen,
  rowActions,
  hasActiveFilters,
  onResetFilters,
  onCreateFirst,
}: TransactionListProps) {
  const t = useT();
  const [pageCount, setPageCount] = useState(1);
  const queryKeyId = JSON.stringify(query);

  // A new filter combination restarts pagination — otherwise "load more"
  // clicked under one filter would silently carry over to the next.
  useEffect(() => {
    setPageCount(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKeyId]);

  const result = useTransactions(householdId, { ...query, limit: PAGE_SIZE * pageCount, offset: 0 });

  const groups = useMemo(() => groupByDay(result.data?.items ?? []), [result.data]);

  if (result.isPending) return <SkeletonList count={8} />;

  if (result.isError) {
    return <ErrorState error={result.error} onRetry={() => void result.refetch()} />;
  }

  const items = result.data.items;
  const total = result.data.total;

  if (items.length === 0) {
    if (hasActiveFilters) {
      return (
        <EmptyState
          icon={<List />}
          title={t("finance.transactions.emptyFiltered.title")}
          action={
            <Button variant="secondary" onClick={onResetFilters}>
              {t("finance.transactions.emptyFiltered.action")}
            </Button>
          }
        />
      );
    }
    return (
      <EmptyState
        icon={<List />}
        title={t("finance.transactions.empty.title")}
        description={t("finance.transactions.empty.description")}
        action={<Button onClick={onCreateFirst}>{t("finance.transactions.empty.action")}</Button>}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {groups.map((group) => {
        const heading = formatDayHeading(group.items[0]?.bookedAt);
        return (
          <Card key={group.key} as="section" padding="none" aria-label={heading} className="pt-3 pb-1.5">
            <h2 className="eyebrow flex items-baseline justify-between gap-3 px-5 text-fg-muted">
              <span className="min-w-0 truncate">{heading}</span>
              <AmountText cents={group.totalCents} size="sm" className="shrink-0" />
            </h2>
            <div>
              {group.items.map((transaction) => (
                <TransactionRow
                  key={transaction.id}
                  transaction={transaction}
                  viewerId={viewerId}
                  categoryLabel={transaction.categoryId ? (categoryLabelById[transaction.categoryId] ?? null) : null}
                  onOpen={() => onOpen(transaction)}
                  actions={rowActions?.(transaction)}
                />
              ))}
            </div>
          </Card>
        );
      })}

      {items.length < total ? (
        <Button variant="secondary" onClick={() => setPageCount((count) => count + 1)} loading={result.isFetching}>
          {t("finance.common.loadMore")}
        </Button>
      ) : null}
    </div>
  );
}
