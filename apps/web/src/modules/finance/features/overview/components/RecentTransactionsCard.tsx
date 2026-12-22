import { AppLink } from "@/lib/nav";
import type { CategoryResponse, TransactionResponse } from "@toon/shared";
import { AmountText } from "@/modules/finance/components/AmountText";
import { OriginBadge } from "@/modules/finance/components/KindBadge";
import { Card, CardHeader } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonList } from "@/components/ui/Skeleton";
import { formatDayMonth } from "@/modules/finance/lib/format";
import { useT } from "@/lib/i18n";

/**
 * The last 5 bookings, compact. Deliberately its OWN row markup, not
 * `WEB-TX`'s `TransactionRow` (docs/spec.md §5: the two feature groups share
 * no file) — it renders straight off `TransactionResponse` through the
 * shared `components/money/*` primitives.
 */
export function RecentTransactionsCard({
  items,
  categories,
  isLoading,
  isError,
  onRetry,
}: {
  items: readonly TransactionResponse[];
  categories: readonly CategoryResponse[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const t = useT();
  const categoryLabels = new Map(categories.map((category) => [category.id, category.label]));

  return (
    <Card className="flex flex-col">
      <CardHeader title={t("finance.balance.recent.title")} className="mb-1" />

      {isLoading ? (
        <SkeletonList count={5} />
      ) : isError ? (
        <ErrorState inline onRetry={onRetry} />
      ) : items.length === 0 ? (
        <p className="py-2 text-sm text-fg-muted">{t("finance.transactions.empty.description")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {items.map((transaction) => (
            <li key={transaction.id}>
              <AppLink
                to="/finance/transactions/$transactionId"
                params={{ transactionId: transaction.id }}
                className="flex min-h-15 items-center gap-3 py-2"
              >
                <span className="w-14 shrink-0 text-sm whitespace-nowrap text-fg-muted">
                  {transaction.dateSource === "estimated" ? "~" : ""}
                  {formatDayMonth(transaction.bookedAt)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-item font-semibold text-fg">{transaction.description}</span>
                  <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-fg-muted">
                    {transaction.origin !== "manual" ? (
                      <OriginBadge origin={transaction.origin} />
                    ) : (
                      <span className="truncate">
                        {(transaction.categoryId && categoryLabels.get(transaction.categoryId)) ||
                          t("finance.balance.byCategory.none")}
                      </span>
                    )}
                  </span>
                </span>
                <AmountText cents={transaction.amountCents} className="shrink-0" />
              </AppLink>
            </li>
          ))}
        </ul>
      )}

      <AppLink
        to="/finance/transactions"
        className="-mb-2 inline-flex min-h-11 items-center self-start text-control font-semibold text-brand-text hover:underline"
      >
        {t("finance.balance.recent.all")}
      </AppLink>
    </Card>
  );
}
