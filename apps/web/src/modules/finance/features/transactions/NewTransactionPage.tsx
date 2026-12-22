/**
 * `/finance/new` — Erfassen, the full-page frame around the same capture form the `QuickAddDialog`
 * sheet shows (docs/spec.md §4.5, toon-finance 1715207).
 *
 * One-handed on a 390px phone: the amount first, in the band (the numeric keypad covers the lower half
 * of the screen the moment it has focus), who paid and for whom, description, category and date chips,
 * tags, and a sticky "Buchen" bar (`.bottom-tabbar`, never `bottom-0`: toon-finance gotcha 15). Nothing
 * sits behind a "Mehr Details" disclosure.
 *
 * Both frames share `useCreateTransactionForm`, so the validation, the `mutationId` minting (AT CALL
 * TIME, never inside the mutation function: gotcha 10), the clear-and-stay behaviour and the undo
 * toast exist exactly once. After booking the user STAYS here: the form clears (kind excepted), a
 * toast confirms it and "Rückgängig" deletes the just-created row.
 */
import type { FormEvent, ReactNode } from "react";
import { PageHeader } from "@/modules/finance/components/PageHeader";
import { Button } from "@/components/ui/Button";
import { LoadingBlock } from "@/components/ui/Spinner";
import { useT } from "@/lib/i18n";
import { useUnsavedWork } from "@/lib/unsavedWork";
import { useQuickAddHostedHere } from "@/modules/finance/lib/quick-add";
import { AmountInput } from "./components/AmountInput";
import { BalanceAfter } from "./components/BalanceAfter";
import { InviteSecondPerson } from "./components/InviteSecondPerson";
import { TransactionFormFields } from "./components/TransactionFormFields";
import { useCreateTransactionForm } from "./lib/useCreateForm";

/** The amount stands in the band, outside the `<form>`: the id ties them together. */
const FORM_ID = "new-transaction-form";

export function NewTransactionPage() {
  const t = useT();
  const form = useCreateTransactionForm();

  useUnsavedWork(form.isDirty);
  // This screen IS the capture form, so `n` and the other openers stand down: they would open a
  // SECOND, independent draft over this one (toon-finance gotcha 65).
  useQuickAddHostedHere();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    form.submit();
  }

  const header = (children?: ReactNode) => (
    <PageHeader title={t("finance.transactions.new.title")} back={{ to: "/finance", label: t("finance.common.back") }}>
      {children}
    </PageHeader>
  );

  if (form.isLoadingOther || !form.hasOther) {
    return (
      <div className="flex flex-col gap-4">
        {header()}
        {form.isLoadingOther ? <LoadingBlock /> : <InviteSecondPerson />}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      {header(
        <AmountInput
          form={FORM_ID}
          valueCents={form.state.amountCents}
          onChange={(amountCents) => form.patch({ amountCents })}
          error={form.errors.amountCents}
          autoFocus
        />,
      )}
      <form id={FORM_ID} onSubmit={handleSubmit} className="flex flex-1 flex-col gap-5">
        <div className="mx-auto w-full max-w-2xl flex-1">
          <TransactionFormFields
            householdId={form.householdId}
            otherName={form.otherName}
            value={form.state}
            onChange={form.patch}
            errors={form.errors}
          />
        </div>

        <div className="sticky bottom-tabbar z-20 -mb-1 bleed-gutter-inset bg-bg pt-3 after:absolute after:inset-x-0 after:top-full after:h-[calc(env(safe-area-inset-bottom,0px)+1rem)] after:bg-bg">
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
            <BalanceAfter form={form} />
            <Button type="submit" size="lg" fullWidth loading={form.isPending}>
              {t("finance.transactions.form.submitCreate")}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
