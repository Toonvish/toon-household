/**
 * "Danach schuldet Robin dir 1.296,81 €", above the "Buchen" button: the balance as it will be with this booking.
 *
 * Nothing until there is an amount, and nothing while an earlier booking is still on its way (the offline outbox): the
 * cached balance does not contain it, so the sum would be wrong.
 */
import { useMutationState, useQuery } from "@tanstack/react-query";
import { deltaForTransaction, kindToStorage } from "@toon/shared";
import { useT } from "@/lib/i18n";
import { useCurrentUser } from "@/lib/session";
import { formatCurrency } from "@/modules/finance/lib/format";
import { isFinanceOutboxMutation } from "@/modules/finance/lib/pending-sync";
import { balanceQuery } from "@/modules/finance/lib/queries";
import type { CreateTransactionForm } from "../lib/useCreateForm";

export function BalanceAfter({ form }: { form: CreateTransactionForm }) {
  const t = useT();
  const viewer = useCurrentUser();
  const balance = useQuery(balanceQuery(form.householdId));
  const underway = useMutationState({
    filters: {
      status: "pending",
      predicate: (mutation) => isFinanceOutboxMutation(mutation.options.mutationKey),
    },
    select: () => 1 as const,
  });

  const { amountCents, kind } = form.state;
  if (!amountCents || !form.otherId || !balance.data || underway.length > 0) return null;

  const stored = kindToStorage(kind, viewer.id, form.otherId);
  const after = balance.data.viewerBalanceCents + deltaForTransaction({ ...stored, amountCents }, viewer.id);
  const name = form.otherName ?? "";

  return (
    <p className="text-center text-sm text-fg-muted">
      {after === 0 ? (
        t("finance.capture.afterSettled")
      ) : (
        <>
          {t(after > 0 ? "finance.capture.afterOwesYou" : "finance.capture.afterYouOwe", { name })}{" "}
          <strong className="font-bold tabular-nums text-fg">{formatCurrency(Math.abs(after))}</strong>
        </>
      )}
    </p>
  );
}
