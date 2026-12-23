/**
 * `/transactions/$transactionId` (docs/spec.md §4.4). Shows every field the
 * wire carries, including the derived ones (`otherShareCents` /
 * `payerShareCents` / `balanceDeltaCents`) so nothing is re-derived
 * client-side. Only a `manual` row gets "Bearbeiten"/"Löschen" — a generated
 * one shows `finance.transactions.generatedHint` and a link to `/plan` instead
 * (docs/spec.md §4.4, "Automatisch erzeugte Monatsbuchungen").
 */
import { useState, type ReactNode } from "react";
import { AppLink, useAppNavigate, useRouteParam } from "@/lib/nav";
import { Pencil, Trash2 } from "lucide-react";
import { projectKind } from "@toon/shared";
import { AmountText } from "@/modules/finance/components/AmountText";
import { OriginBadge } from "@/modules/finance/components/KindBadge";
import { PageHeader } from "@/modules/finance/components/PageHeader";
import { ActionMenu } from "@/components/ui/ActionMenu";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingBlock } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/lib/i18n";
import { categoryIcon } from "@/modules/finance/lib/category-icons";
import { formatCurrency, formatDate, formatDateTime } from "@/modules/finance/lib/format";
import { useCurrentUser, useRequiredHouseholdId } from "@/lib/session";
import { useFinanceHousehold, useOtherParticipant } from "@/modules/finance/lib/participants";
import { TX_KIND_HINT_KEYS, TX_KIND_LABEL_KEYS, translateKind } from "./lib/kinds";
import { useCategoriesForPicker, useDeleteTransactionMutation, useTransaction } from "./lib/queries";

export function TransactionDetailPage() {
  const t = useT();
  const toast = useToast();
  const navigate = useAppNavigate();
  const transactionId = useRouteParam("transactionId") ?? "";
  const householdId = useRequiredHouseholdId();
  const viewer = useCurrentUser();
  const { memberSlot } = useFinanceHousehold();
  const { member: other } = useOtherParticipant();

  const [deleteOpen, setDeleteOpen] = useState(false);
  const transactionQuery = useTransaction(householdId, transactionId);
  const categoriesQuery = useCategoriesForPicker(householdId);
  const deleteMutation = useDeleteTransactionMutation();

  const back = { to: "/finance/transactions", label: t("finance.common.back") };

  if (transactionQuery.isPending || transactionQuery.isError) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={t("finance.transactions.detail.title")} back={back} />
        {transactionQuery.isError ? (
          <ErrorState error={transactionQuery.error} onRetry={() => void transactionQuery.refetch()} />
        ) : (
          <LoadingBlock />
        )}
      </div>
    );
  }

  const tx = transactionQuery.data;
  const isManual = tx.origin === "manual";
  const kind = projectKind({ payerId: tx.payerId, splitMode: tx.splitMode }, viewer.id);
  const paidByViewer = tx.payerId === viewer.id;
  const ownShareCents = paidByViewer ? tx.payerShareCents : tx.otherShareCents;
  const theirShareCents = paidByViewer ? tx.otherShareCents : tx.payerShareCents;
  const viewerBalanceDelta = memberSlot === 2 ? -tx.balanceDeltaCents : tx.balanceDeltaCents;
  const otherName = other?.displayName ?? "";
  const category = tx.categoryId
    ? (categoriesQuery.data?.items.find((item) => item.id === tx.categoryId) ?? null)
    : null;
  const CategoryIcon = categoryIcon(category?.slug);
  const createdByName =
    tx.createdBy === null ? null : tx.createdBy === viewer.id ? viewer.name : (other?.displayName ?? null);

  function goBack() {
    navigate({ to: "/finance/transactions" });
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <PageHeader
        title={t("finance.transactions.detail.title")}
        back={back}
        actions={
          isManual ? (
            <ActionMenu
              triggerVariant="ghost"
              items={[
                {
                  label: t("finance.common.edit"),
                  icon: <Pencil />,
                  onSelect: () =>
                    navigate({ to: "/finance/transactions/$transactionId/edit", params: { transactionId } }),
                },
                {
                  label: t("finance.common.delete"),
                  icon: <Trash2 />,
                  variant: "danger",
                  onSelect: () => setDeleteOpen(true),
                },
              ]}
            />
          ) : null
        }
      >
        <div className="pb-2">
          <p className="font-display text-display-4xl font-bold break-words tabular-nums">
            {formatCurrency(tx.amountCents)}
          </p>
          <p className="mt-2 text-item font-semibold break-words">{tx.description}</p>
          <p className="mt-0.5 text-sm">
            {tx.dateSource === "estimated" ? "~ " : ""}
            {formatDate(tx.bookedAt)}
            {tx.dateSource === "estimated" ? ` · ${t("finance.transactions.dateEstimated")}` : ""}
          </p>
        </div>
      </PageHeader>

      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        <Card className="flex flex-col">
          <dl className="flex flex-col">
            <DetailRow label={t("finance.transactions.form.kind")}>
              {kind ? translateKind(t, TX_KIND_LABEL_KEYS[kind], { name: otherName }) : "—"}
            </DetailRow>
            <DetailRow label={t("finance.common.category")}>
              <span className="inline-flex items-center gap-2">
                <CategoryIcon aria-hidden="true" className="size-5 shrink-0 text-tone-soft-fg" />
                {category?.label ?? t("finance.transactions.form.categoryNone")}
              </span>
            </DetailRow>
            {!isManual ? (
              <DetailRow label={t("finance.transactions.filter.origin")}>
                <OriginBadge origin={tx.origin} />
              </DetailRow>
            ) : null}
          </dl>
          {kind ? (
            <p className="mt-1 text-sm text-fg-muted">
              {translateKind(t, TX_KIND_HINT_KEYS[kind], { name: otherName })}
            </p>
          ) : null}
          {tx.tags.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {tx.tags.map((tag) => (
                <Badge key={tag.id}>{tag.name}</Badge>
              ))}
            </div>
          ) : null}
        </Card>

        <Card className="flex flex-col">
          <ul className="flex flex-col gap-1.5 text-item text-fg">
            <li>
              {paidByViewer
                ? t("finance.transactions.paidByYou")
                : t("finance.transactions.paidBy", { name: otherName })}
            </li>
            <li>{t("finance.transactions.yourShare", { amount: formatCurrency(ownShareCents) })}</li>
            <li>
              {t("finance.transactions.theirShare", { name: otherName, amount: formatCurrency(theirShareCents) })}
            </li>
          </ul>
          <dl className="mt-2">
            <DetailRow label={t("finance.transactions.detail.balanceEffect")}>
              <AmountText cents={viewerBalanceDelta} showPlusSign />
            </DetailRow>
          </dl>
        </Card>
      </div>

      {!isManual ? (
        <Card>
          <p className="text-sm text-fg-muted">{t("finance.transactions.generatedHint")}</p>
          <AppLink
            to="/finance/plan"
            className="-mb-2 inline-flex min-h-11 items-center text-control font-semibold text-brand-text underline-offset-2 hover:underline"
          >
            {t("finance.nav.plan")}
          </AppLink>
        </Card>
      ) : null}

      <p className="text-center text-sm text-fg-subtle">
        {createdByName ? <>{t("finance.transactions.detail.createdBy", { name: createdByName })} · </> : null}
        {t("finance.transactions.detail.createdAt", { date: formatDateTime(tx.createdAt) })}
      </p>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          await new Promise<void>((resolve, reject) => {
            deleteMutation.mutate(
              { householdId, transactionId, mutationId: crypto.randomUUID() },
              {
                onSuccess: () => {
                  toast.success(t("finance.transactions.toast.deleted"));
                  resolve();
                  goBack();
                },
                onError: (error) => {
                  toast.fromError(error);
                  reject(error);
                },
              },
            );
          });
        }}
        title={t("finance.transactions.deleteConfirm.title")}
        description={t("finance.transactions.deleteConfirm.body", {
          description: tx.description,
          amount: formatCurrency(tx.amountCents),
        })}
        destructive
      />
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap min-h-11 items-center justify-between gap-4">
      <dt className="shrink-0 text-sm text-fg-muted">{label}</dt>
      <dd className="min-w-0 text-right text-item font-semibold text-fg">{children}</dd>
    </div>
  );
}
