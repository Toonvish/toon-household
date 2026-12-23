/** In den Vorrat (`/pantry/new?place=`); "Und noch eins" saves and keeps the form open at the same place. */
import { CreatePantryItemRequestSchema, PANTRY_PLACES } from "@toon/shared";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { Button, useToast } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useSearchParams } from "@/lib/navigation";
import { useCanMutate } from "@/lib/session";
import { useDraftForm } from "@/lib/use-draft-form";
import { ItemForm } from "@/modules/pantry/components/ItemForm";
import { itemBody, itemDraftErrors, newItemDraft } from "@/modules/pantry/lib/form";
import { useCreateItem, usePantry } from "@/modules/pantry/lib/queries";

export function NewItemPage() {
  const t = useT();
  const toast = useToast();
  const search = useSearchParams();
  const { householdId, today } = usePantry();
  const { canMutate } = useCanMutate();
  const create = useCreateItem(householdId);
  const place = PANTRY_PLACES.find((value) => value === search.place) ?? "freezer";
  const form = useDraftForm({
    initial: newItemDraft(place, today),
    schema: CreatePantryItemRequestSchema,
    toBody: itemBody,
    check: itemDraftErrors,
    pending: create.isPending,
    send: create.mutate,
    onSaved: (item) => toast.success(t("pantry.form.savedToast", { name: item.name })),
    destination: () => ({ to: "/pantry" }),
  });

  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader title={t("pantry.form.newTitle")} back={{ to: "/pantry", label: t("pantry.common.back") }} />
      <ItemForm
        form={form}
        pending={create.isPending}
        today={today}
        secondary={
          <Button
            variant="secondary"
            size="lg"
            className="px-5!"
            disabled={!canMutate || create.isPending}
            onClick={() => form.submit({ next: (saved) => newItemDraft(saved.place, today) })}
          >
            {t("pantry.form.again")}
          </Button>
        }
      />
    </div>
  );
}
