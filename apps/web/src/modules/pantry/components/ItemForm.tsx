/** The fields of a stock entry; In den Vorrat and the entry's own screen bring the draft and what a save does. */
import { PANTRY_LIMITS, PANTRY_PLACES } from "@toon/shared";
import type { FormEvent, ReactNode } from "react";
import { Card, Chip, FormBar, Input } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useCanMutate } from "@/lib/session";
import { DiscardDialog, type DraftForm } from "@/lib/use-draft-form";
import { PLACE_ICONS, placeLabel } from "@/modules/pantry/lib/display";
import type { ItemDraft } from "@/modules/pantry/lib/form";
import { QuickDates } from "./QuickDates";

export function ItemForm({
  form,
  pending,
  today,
  secondary,
}: {
  form: DraftForm<ItemDraft>;
  pending: boolean;
  today: string;
  /** Left of "Speichern". */
  secondary: ReactNode;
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
          label={t("pantry.form.name")}
          value={draft.name}
          maxLength={PANTRY_LIMITS.nameMax}
          autoComplete="off"
          error={errors.name}
          onChange={(event) => set({ name: event.target.value })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label={t("pantry.form.quantity")}
            inputMode="decimal"
            value={draft.quantity}
            autoComplete="off"
            error={errors.quantity}
            onChange={(event) => set({ quantity: event.target.value })}
          />
          <Input
            label={t("pantry.form.unit")}
            placeholder={t("pantry.form.unitPlaceholder")}
            value={draft.unit}
            maxLength={PANTRY_LIMITS.unitMax}
            autoComplete="off"
            error={errors.unit}
            onChange={(event) => set({ unit: event.target.value })}
          />
        </div>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-semibold">{t("pantry.form.place")}</legend>
          <div className="flex flex-wrap gap-2">
            {PANTRY_PLACES.map((place) => {
              const Icon = PLACE_ICONS[place];
              return (
                <Chip
                  key={place}
                  size="md"
                  label={placeLabel(place)}
                  leadingIcon={<Icon aria-hidden="true" className="size-4.5 shrink-0" />}
                  selected={draft.place === place}
                  onSelect={() => set({ place })}
                />
              );
            })}
          </div>
        </fieldset>
      </Card>

      <Card className="flex flex-col gap-4 rounded-block!">
        <Input
          type="date"
          label={t("pantry.form.bestBefore")}
          optional
          value={draft.bestBefore}
          error={errors.bestBefore}
          onChange={(event) => set({ bestBefore: event.target.value })}
        />
        <QuickDates today={today} value={draft.bestBefore} onSelect={(bestBefore) => set({ bestBefore })} />
        <Input
          label={t("pantry.form.minQuantity")}
          optional
          inputMode="decimal"
          placeholder={t("pantry.form.minPlaceholder")}
          hint={t("pantry.form.minHint")}
          value={draft.minQuantity}
          autoComplete="off"
          error={errors.minQuantity}
          onChange={(event) => set({ minQuantity: event.target.value })}
        />
      </Card>

      <Card className="flex flex-col gap-4 rounded-block!">
        <Input
          type="date"
          label={t("pantry.form.storedOn")}
          optional
          value={draft.storedOn}
          error={errors.storedOn}
          onChange={(event) => set({ storedOn: event.target.value })}
        />
        <Input
          label={t("pantry.form.note")}
          optional
          value={draft.note}
          maxLength={PANTRY_LIMITS.noteMax}
          autoComplete="off"
          error={errors.note}
          onChange={(event) => set({ note: event.target.value })}
        />
      </Card>

      <FormBar submitLabel={t("pantry.common.save")} pending={pending} disabledReason={reason} secondary={secondary} />
      <DiscardDialog guard={form.guard} />
    </form>
  );
}
