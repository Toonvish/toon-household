/** The fields of a device; Neu and Bearbeiten bring the draft and what a save does. */
import { CONTRACT_DEVICE_CATEGORIES, CONTRACT_LIMITS } from "@toon/shared";
import type { FormEvent } from "react";
import { CancelLink, Card, FormBar, Input, Select, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useCanMutate } from "@/lib/session";
import { DiscardDialog, type DraftForm } from "@/lib/use-draft-form";
import { monthsLabel } from "@/modules/contracts/lib/display";
import { withCurrent, type DeviceDraft } from "@/modules/contracts/lib/form";

const WARRANTIES = ["0", "12", "24", "36", "60", "120"];

export function DeviceForm({
  form,
  pending,
  back,
}: {
  form: DraftForm<DeviceDraft>;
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

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-4">
      <Card className="flex flex-col gap-4 rounded-block!">
        <Input
          label={t("contracts.deviceForm.name")}
          placeholder={t("contracts.deviceForm.namePlaceholder")}
          value={draft.name}
          maxLength={CONTRACT_LIMITS.nameMax}
          autoComplete="off"
          error={errors.name}
          onChange={(event) => set({ name: event.target.value })}
        />
        <Select
          label={t("contracts.device.category")}
          value={draft.category}
          options={CONTRACT_DEVICE_CATEGORIES.map((value) => ({
            value,
            label: t(`contracts.deviceCategory.${value}`),
          }))}
          onChange={(event) => set({ category: event.target.value as DeviceDraft["category"] })}
        />
        <Input
          label={t("contracts.device.location")}
          optional
          value={draft.location}
          maxLength={CONTRACT_LIMITS.lineMax}
          autoComplete="off"
          error={errors.location}
          onChange={(event) => set({ location: event.target.value })}
        />
      </Card>

      <Card className="flex flex-col gap-4 rounded-block!">
        <Input
          type="date"
          label={t("contracts.device.purchasedOn")}
          optional
          value={draft.purchasedOn}
          error={errors.purchasedOn}
          onChange={(event) => set({ purchasedOn: event.target.value })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label={t("contracts.device.price")}
            inputMode="decimal"
            placeholder="0,00"
            value={draft.priceCents}
            autoComplete="off"
            rightSlot={<span className="pr-2">€</span>}
            error={errors.priceCents}
            onChange={(event) => set({ priceCents: event.target.value })}
          />
          <Select
            label={t("contracts.deviceForm.warranty")}
            value={draft.warrantyMonths}
            options={withCurrent(WARRANTIES, draft.warrantyMonths).map((value) => ({
              value,
              label: value === "0" ? t("contracts.deviceForm.noWarranty") : monthsLabel(Number(value)),
            }))}
            onChange={(event) => set({ warrantyMonths: event.target.value })}
          />
        </div>
      </Card>

      <Card className="flex flex-col gap-4 rounded-block!">
        <Input
          label={t("contracts.device.model")}
          optional
          value={draft.model}
          maxLength={CONTRACT_LIMITS.lineMax}
          autoComplete="off"
          error={errors.model}
          onChange={(event) => set({ model: event.target.value })}
        />
        <Input
          label={t("contracts.device.serialNumber")}
          optional
          value={draft.serialNumber}
          maxLength={CONTRACT_LIMITS.lineMax}
          autoComplete="off"
          error={errors.serialNumber}
          onChange={(event) => set({ serialNumber: event.target.value })}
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
        submitLabel={t("contracts.deviceForm.submit")}
        pending={pending}
        disabledReason={reason}
        secondary={<CancelLink {...back} label={t("common.form.cancel")} />}
      />
      <DiscardDialog guard={form.guard} />
    </form>
  );
}
