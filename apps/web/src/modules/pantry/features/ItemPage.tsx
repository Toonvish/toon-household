/** One stock entry (`/pantry/items/$itemId`): the form is the detail screen, there is nothing else to show. */
import { UpdatePantryItemRequestSchema, type PantryItem } from "@toon/shared";
import { PackageX, Trash2 } from "lucide-react";
import { useState } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { ActionMenu, CancelLink, ConfirmDialog, EmptyState, ErrorState, Skeleton, useToast } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useRouteParam } from "@/lib/nav";
import { useCanMutate } from "@/lib/session";
import { useDraftForm } from "@/lib/use-draft-form";
import { ItemForm } from "@/modules/pantry/components/ItemForm";
import { itemBody, itemDraft, itemDraftErrors } from "@/modules/pantry/lib/form";
import { useDeleteItem, usePantry, useUpdateItem } from "@/modules/pantry/lib/queries";

export function ItemPage() {
  const t = useT();
  const itemId = useRouteParam("itemId") ?? "";
  const { householdId, today, query } = usePantry();
  const found = query.data?.items.find((item) => item.id === itemId);
  // Kept while a deletion refetches the list under the form.
  const [item, setItem] = useState(found);
  if (found && item?.id !== found.id) setItem(found);

  if (item?.id === itemId) return <EditItem key={item.id} item={item} householdId={householdId} today={today} />;
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader title={t("pantry.module.name")} back={{ to: "/pantry", label: t("pantry.common.back") }} />
      {query.isPending ? (
        <Skeleton lines={5} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <EmptyState
          icon={<PackageX />}
          title={t("pantry.common.goneTitle")}
          description={t("pantry.common.goneBody")}
        />
      )}
    </div>
  );
}

function EditItem({ item, householdId, today }: { item: PantryItem; householdId: string; today: string }) {
  const t = useT();
  const toast = useToast();
  const { canMutate } = useCanMutate();
  const update = useUpdateItem(householdId);
  const remove = useDeleteItem(householdId);
  const [confirming, setConfirming] = useState(false);
  const back = "/pantry";
  const form = useDraftForm({
    initial: itemDraft(item),
    schema: UpdatePantryItemRequestSchema,
    toBody: itemBody,
    check: itemDraftErrors,
    pending: update.isPending || remove.isPending,
    send: (body, callbacks) => update.mutate({ id: item.id, body }, callbacks),
    onSaved: () => toast.success(t("pantry.form.savedToast", { name: item.name })),
    destination: () => ({ to: back }),
  });

  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader
        title={item.name}
        back={{ to: back, label: t("pantry.common.back") }}
        actions={
          <ActionMenu
            triggerVariant="ghost"
            title={item.name}
            items={[
              {
                label: t("pantry.common.delete"),
                icon: <Trash2 />,
                variant: "danger",
                disabled: !canMutate,
                onSelect: () => setConfirming(true),
              },
            ]}
          />
        }
      />
      <ItemForm
        form={form}
        pending={update.isPending}
        today={today}
        secondary={<CancelLink to={back} label={t("common.form.cancel")} />}
      />
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          remove.mutate(item.id, {
            onSuccess: () => form.leave({ to: back }),
            onError: (error) => toast.fromError(error),
          });
        }}
        title={t("pantry.form.deleteConfirm", { name: item.name })}
        confirmLabel={t("pantry.common.delete")}
        destructive
      />
    </div>
  );
}
