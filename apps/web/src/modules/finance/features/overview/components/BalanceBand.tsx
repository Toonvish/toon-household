import type { BalanceResponse } from "@toon/shared";
import { AmountText } from "@/modules/finance/components/AmountText";
import { Dialog } from "@/components/ui/Dialog";
import { formatCurrency, formatDateTime } from "@/modules/finance/lib/format";
import { useT } from "@/lib/i18n";

/**
 * The one number that matters (docs/spec.md §4.3), in the overview's band: who owes whom in words, the amount, and
 * "Ausgleichen". The words carry the direction, so the amount needs neither a sign nor a colour of its own.
 */
export function BalanceBand({
  balance,
  otherName,
  onSettle,
  settleBlockedReason,
}: {
  /** `undefined` while loading: the band keeps its height. */
  balance: BalanceResponse | undefined;
  otherName: string;
  onSettle: () => void;
  /** Why settling is not possible right now (offline, an unconfirmed address). */
  settleBlockedReason: string | undefined;
}) {
  const t = useT();
  const cents = balance?.viewerBalanceCents;

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-3 pb-1" aria-busy={cents === undefined}>
      <div className="min-w-0">
        <p className="text-control font-semibold">
          {cents === undefined
            ? "\u00a0"
            : cents === 0
              ? t("finance.today.settled")
              : t(cents > 0 ? "finance.today.owesYou" : "finance.today.youOwe", { name: otherName })}
        </p>
        <p className="mt-1 font-display text-display-2xl font-bold tabular-nums min-[24rem]:text-display-3xl lg:text-display-4xl">
          {cents === undefined ? "\u00a0" : formatCurrency(Math.abs(cents))}
        </p>
      </div>
      {cents !== undefined && cents !== 0 ? (
        <button
          type="button"
          onClick={onSettle}
          disabled={settleBlockedReason !== undefined}
          title={settleBlockedReason}
          className="inline-flex min-h-12 shrink-0 items-center rounded-full bg-band-action px-4 min-[24rem]:px-5 text-control font-bold text-on-tone transition-transform duration-150 active:scale-[0.985] disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-band-fg"
        >
          {t("finance.overview.settle")}
        </button>
      ) : null}
    </div>
  );
}

/**
 * How the figure came to be, behind the band's "Details" button.
 *
 * The API's `breakdown` (`splitOtherCents`/`forOtherCents`/`settledCents`) is always expressed from `member_slot 1`'s
 * perspective, same as `balanceCents`; only `viewerBalanceCents` is negated for a slot-2 viewer (`docs/spec.md §3.8`).
 * So the three sub-totals are negated here by the same factor, otherwise a slot-2 viewer would see a breakdown whose
 * sign disagrees with the headline it is supposed to explain.
 */
export function BalanceDetailsDialog({
  open,
  onClose,
  balance,
  otherName,
}: {
  open: boolean;
  onClose: () => void;
  balance: BalanceResponse;
  otherName: string;
}) {
  const t = useT();
  const { viewerBalanceCents, balanceCents, breakdown, asOf } = balance;
  // `balanceCents` is un-negated slot-1 truth; `viewerSign` recovers the factor that turned it into
  // `viewerBalanceCents`, so the breakdown reads in the same perspective as the headline.
  const viewerSign = balanceCents === 0 || viewerBalanceCents === balanceCents ? 1 : -1;
  const amount = formatCurrency(Math.abs(viewerBalanceCents));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("finance.balance.breakdown.title")}
      description={t("finance.balance.asOf", { date: formatDateTime(asOf) })}
      size="sm"
    >
      <dl className="flex flex-col">
        <BreakdownRow label={t("finance.balance.breakdown.split")} cents={breakdown.splitOtherCents * viewerSign} />
        <BreakdownRow
          label={t("finance.balance.breakdown.forOther", { name: otherName })}
          cents={breakdown.forOtherCents * viewerSign}
        />
        <BreakdownRow label={t("finance.balance.breakdown.settled")} cents={breakdown.settledCents * viewerSign} />
      </dl>
      <div className="mt-2 rounded-control bg-tone-soft px-4 py-3 text-tone-soft-fg">
        <p className="text-item font-semibold">
          {viewerBalanceCents === 0
            ? t("finance.balance.settled")
            : t(viewerBalanceCents > 0 ? "finance.balance.owesYou" : "finance.balance.youOwe", {
                name: otherName,
                amount,
              })}
        </p>
        <p className="mt-0.5 text-sm">{t("finance.balance.breakdown.count", { count: breakdown.transactionCount })}</p>
      </div>
    </Dialog>
  );
}

function BreakdownRow({ label, cents }: { label: string; cents: number }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-3">
      <dt className="min-w-0 text-item text-fg">{label}</dt>
      <dd className="shrink-0">
        <AmountText cents={cents} showPlusSign />
      </dd>
    </div>
  );
}
