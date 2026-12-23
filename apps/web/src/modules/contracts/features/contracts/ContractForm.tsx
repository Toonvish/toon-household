/** The fields of a contract; Neu and Bearbeiten bring the draft and what a save does. */
import { CONTRACT_CATEGORIES, CONTRACT_INTERVALS, CONTRACT_LIMITS, type ContractNoticeUnit } from "@toon/shared";
import type { FormEvent } from "react";
import { CancelLink, Card, FormBar, Input, Select, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useCanMutate } from "@/lib/session";
import { DiscardDialog, type DraftForm } from "@/lib/use-draft-form";
import { monthsLabel, noticeLabel } from "@/modules/contracts/lib/display";
import { withCurrent, type ContractDraft } from "@/modules/contracts/lib/form";

const NOTICES = [
  "0:months",
  "2:weeks",
  "4:weeks",
  "1:months",
  "6:weeks",
  "2:months",
  "3:months",
  "6:months",
  "12:months",
];
const RENEWALS = ["0", "1", "3", "6", "12", "24"];

export function ContractForm({
  form,
  pending,
  back,
}: {
  form: DraftForm<ContractDraft>;
  pending: boolean;
  back: { to: string; params?: Record<string, string> };
}) {
  const t = useT();
  const { reason } = useCanMutate();
  const { draft, set, errors } = form;

  function submit(event: FormEvent) {
    event.preventDefault();
    form.submit();
  }

  function noticeText(value: string): string {
    const [count, unit] = value.split(":");
    return count === "0" ? t("contracts.form.noNotice") : noticeLabel(Number(count), unit as ContractNoticeUnit);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-4">
      <Card className="flex flex-col gap-4 rounded-block!">
        <Input
          label={t("contracts.form.name")}
          placeholder={t("contracts.form.namePlaceholder")}
          value={draft.name}
          maxLength={CONTRACT_LIMITS.nameMax}
          autoComplete="off"
          error={errors.name}
          onChange={(event) => set({ name: event.target.value })}
        />
        <Input
          label={t("contracts.form.provider")}
          optional
          value={draft.provider}
          maxLength={CONTRACT_LIMITS.lineMax}
          autoComplete="off"
          error={errors.provider}
          onChange={(event) => set({ provider: event.target.value })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label={t("contracts.form.amount")}
            inputMode="decimal"
            placeholder="0,00"
            value={draft.amountCents}
            autoComplete="off"
            rightSlot={<span className="pr-2">€</span>}
            error={errors.amountCents}
            onChange={(event) => set({ amountCents: event.target.value })}
          />
          <Select
            label={t("contracts.form.interval")}
            value={draft.interval}
            options={CONTRACT_INTERVALS.map((value) => ({ value, label: t(`contracts.interval.${value}`) }))}
            onChange={(event) => set({ interval: event.target.value as ContractDraft["interval"] })}
          />
        </div>
        <Select
          label={t("contracts.form.category")}
          value={draft.category}
          options={CONTRACT_CATEGORIES.map((value) => ({ value, label: t(`contracts.category.${value}`) }))}
          onChange={(event) => set({ category: event.target.value as ContractDraft["category"] })}
        />
      </Card>

      <Card as="section" className="flex flex-col gap-4 rounded-block!">
        <h2 className="font-display text-display-md font-bold">{t("contracts.form.term")}</h2>
        <Input
          type="date"
          label={t("contracts.form.termEnd")}
          optional
          hint={t("contracts.form.termEndHint")}
          value={draft.termEnd}
          error={errors.termEnd}
          onChange={(event) => set({ termEnd: event.target.value })}
        />
        <div className="grid grid-cols-2 items-end gap-3">
          <Select
            label={t("contracts.form.notice")}
            value={draft.notice}
            options={withCurrent(NOTICES, draft.notice).map((value) => ({ value, label: noticeText(value) }))}
            onChange={(event) => set({ notice: event.target.value })}
          />
          {draft.termEnd ? (
            <Select
              label={t("contracts.form.renewal")}
              value={draft.renewalMonths}
              options={withCurrent(RENEWALS, draft.renewalMonths).map((value) => ({
                value,
                label: value === "0" ? t("contracts.form.noRenewal") : monthsLabel(Number(value)),
              }))}
              onChange={(event) => set({ renewalMonths: event.target.value })}
            />
          ) : null}
        </div>
      </Card>

      <Card className="flex flex-col gap-4 rounded-block!">
        <Input
          label={t("contracts.form.customerNumber")}
          optional
          value={draft.customerNumber}
          maxLength={CONTRACT_LIMITS.lineMax}
          autoComplete="off"
          error={errors.customerNumber}
          onChange={(event) => set({ customerNumber: event.target.value })}
        />
        <Textarea
          label={t("contracts.common.notes")}
          optional
          autoGrow
          rows={3}
          value={draft.notes}
          maxLength={CONTRACT_LIMITS.notesMax}
          error={errors.notes}
          onChange={(event) => set({ notes: event.target.value })}
        />
      </Card>

      <FormBar
        submitLabel={t("contracts.form.submit")}
        pending={pending}
        disabledReason={reason}
        secondary={<CancelLink {...back} label={t("common.form.cancel")} />}
      />
      <DiscardDialog guard={form.guard} />
    </form>
  );
}
