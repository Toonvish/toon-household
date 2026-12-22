/**
 * `/transactions/$transactionId/edit` (docs/spec.md §4.5). Same fields as
 * `/new` (`TransactionFormFields`), but "Speichern" navigates back to the
 * detail screen instead of clearing and staying — the two screens are kept
 * separate for exactly this reason (docs/spec.md §4.5: "nach dem Speichern
 * bleiben" vs. "nach dem Speichern zurück" must not fork through a flag in
 * one component).
 *
 * A generated row (`origin !== "manual"`) never reaches the form: the API
 * would 409 `transaction_generated` anyway, so this screen shows the same
 * non-editable notice as the detail page instead of a doomed submit button.
 *
 * After a save the screen leaves in an effect, once the dirty flag is down:
 * the guard keeps the `dirty` of the last render, so navigating straight from
 * `onSuccess` asked about input that was already saved.
 */
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useAppNavigate, useNavigationGuard, useRouteParam } from "@/lib/nav";
import { PageHeader } from "@/modules/finance/components/PageHeader";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingBlock } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/lib/i18n";
import { useCurrentUser, useRequiredHouseholdId } from "@/lib/session";
import { useOtherParticipant } from "@/modules/finance/lib/participants";
import { clearField, type FieldErrors } from "@/lib/validation";
import { AmountInput } from "./components/AmountInput";
import {
  categoryIdToSave,
  formStateFromTransaction,
  resolvedBookedAtIso,
  TransactionFormFields,
  type TransactionFormState,
} from "./components/TransactionFormFields";
import { useCategoriesForPicker, useTransaction, useUpdateTransactionMutation } from "./lib/queries";

/** The amount stands in the band, outside the `<form>`: the id ties them together. */
const FORM_ID = "edit-transaction-form";

export function EditTransactionPage() {
  const t = useT();
  const toast = useToast();
  const navigate = useAppNavigate();
  const transactionId = useRouteParam("transactionId") ?? "";
  const householdId = useRequiredHouseholdId();
  const viewer = useCurrentUser();
  const { member: other } = useOtherParticipant();

  const transactionQuery = useTransaction(householdId, transactionId);
  const categoriesQuery = useCategoriesForPicker(householdId);
  const updateMutation = useUpdateTransactionMutation();

  const [state, setState] = useState<TransactionFormState | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [categoryPicked, setCategoryPicked] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  const blocker = useNavigationGuard(dirty);

  useEffect(() => {
    if (!transactionQuery.data || state !== null) return;
    if (transactionQuery.data.origin !== "manual") return;
    // The form shows the category by name, so it waits for the list (a reload has the row first). A failed load does not
    // block the edit: `categoryIdToSave` keeps the stored category.
    if (transactionQuery.data.categoryId && categoriesQuery.isPending) return;
    const category = transactionQuery.data.categoryId
      ? (categoriesQuery.data?.items.find((item) => item.id === transactionQuery.data?.categoryId) ?? null)
      : null;
    setState(formStateFromTransaction(transactionQuery.data, viewer.id, category));
    // `state !== null` above keeps a later refetch from resetting an in-progress edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactionQuery.data, categoriesQuery.isPending, viewer.id]);

  useEffect(() => {
    if (saved && !dirty) goToDetail();
    // One redirect after the save; `goToDetail` is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, dirty]);

  function patch(next: Partial<TransactionFormState>) {
    setState((current) => (current ? { ...current, ...next } : current));
    setDirty(true);
    if ("category" in next) setCategoryPicked(true);
    for (const key of Object.keys(next)) {
      if (key === "amountCents") setErrors((current) => clearField(current, "amountCents"));
      if (key === "description") setErrors((current) => clearField(current, "description"));
    }
  }

  function goToDetail() {
    navigate({ to: "/finance/transactions/$transactionId", params: { transactionId } });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!state || !transactionQuery.data) return;

    const description = state.description.trim();
    const nextErrors: FieldErrors = {};
    if (state.amountCents === null) nextErrors.amountCents = t("finance.transactions.form.amountInvalid");
    else if (state.amountCents === 0) nextErrors.amountCents = t("finance.transactions.form.amountZero");
    if (description.length === 0) nextErrors.description = t("finance.transactions.form.descriptionRequired");
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    updateMutation.mutate(
      {
        householdId,
        transactionId,
        kind: state.kind,
        amountCents: state.amountCents as number,
        description,
        categoryId: categoryIdToSave(state, transactionQuery.data.categoryId, categoryPicked),
        tags: state.tags,
        bookedAt: resolvedBookedAtIso(state),
        mutationId: crypto.randomUUID(),
      },
      {
        onSuccess: () => {
          toast.success(t("finance.transactions.toast.updated"));
          setDirty(false);
          setSaved(true);
        },
        onError: (error) => toast.fromError(error),
      },
    );
  }

  const header = (children?: ReactNode) => (
    <PageHeader
      title={t("finance.transactions.edit.title")}
      back={{
        to: "/finance/transactions/$transactionId",
        params: { transactionId },
        label: t("finance.common.back"),
      }}
    >
      {children}
    </PageHeader>
  );

  if (transactionQuery.isError) {
    return (
      <div className="flex flex-col gap-4">
        {header()}
        <ErrorState error={transactionQuery.error} onRetry={() => void transactionQuery.refetch()} />
      </div>
    );
  }

  if (transactionQuery.data && transactionQuery.data.origin !== "manual") {
    return (
      <div className="flex flex-col gap-4">
        {header()}
        <ErrorState
          title={t("finance.transactions.detail.title")}
          description={t("finance.transactions.generatedHint")}
          action={<Button onClick={goToDetail}>{t("finance.common.back")}</Button>}
        />
      </div>
    );
  }

  if (!state) {
    return (
      <div className="flex flex-col gap-4">
        {header()}
        <LoadingBlock />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      {header(
        <AmountInput
          form={FORM_ID}
          valueCents={state.amountCents}
          onChange={(amountCents) => patch({ amountCents })}
          error={errors.amountCents}
          autoFocus
        />,
      )}
      <form id={FORM_ID} onSubmit={handleSubmit} className="flex flex-1 flex-col gap-5">
        <div className="mx-auto w-full max-w-2xl flex-1">
          <TransactionFormFields
            householdId={householdId}
            otherName={other?.displayName ?? null}
            value={state}
            onChange={patch}
            errors={errors}
          />
        </div>

        <div className="sticky bottom-tabbar z-20 -mb-1 bleed-gutter-inset bg-bg pt-3 after:absolute after:inset-x-0 after:top-full after:h-[calc(env(safe-area-inset-bottom,0px)+1rem)] after:bg-bg">
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
            <Button type="submit" size="lg" fullWidth loading={updateMutation.isPending}>
              {t("finance.transactions.form.submitEdit")}
            </Button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={blocker.blocked}
        onClose={() => blocker.reset()}
        onConfirm={() => blocker.proceed()}
        title={t("finance.common.unsavedWarning")}
        confirmLabel={t("finance.common.confirm")}
        cancelLabel={t("finance.common.cancel")}
        destructive
      />
    </div>
  );
}
