/**
 * ShoppingListsPage: `/recipe/shopping`, the household's shopping overview.
 *
 * Several named lists per household, because one household shops in more than one place ("Rewe", "Drogerie",
 * "Getränkemarkt"): the primary list first, then the last-opened one, then alphabetically (`lib/target.ts`). Under them
 * what is still missing from the week's plan; beside or below that the loyalty cards and what was bought.
 *
 * Creating, renaming and deleting a list needs a connection (see the note in lib/offline.ts), so this screen, unlike the
 * list detail, really is read-only offline, and says so. An unconfirmed e-mail address blocks the same three actions for
 * a different reason (the server answers 403), so both conditions fold into one `canManage`, with the address taking
 * precedence in the copy: a signal will come back on its own, a confirmation click will not.
 *
 * This is the ONE screen where `useCanMutate()` must NOT gate the list and plan actions, while `CardsCard`, mounted
 * right here, uses exactly that hook for its own writes: a card write has no offline outbox, a list write does.
 */
import { useState } from "react";
import { ListPlus, ShoppingBasket } from "lucide-react";
import { CreateShoppingListRequestSchema, type ShoppingList } from "@toon/shared";
import { useQuery } from "@tanstack/react-query";
import {
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Skeleton,
  useToast,
} from "@/components/ui";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { errorMessage } from "@/modules/recipe/lib/api";
import { formatRelativeShort } from "@/modules/recipe/lib/format";
import { useT } from "@/lib/i18n";
import { boughtHistoryQuery } from "@/modules/recipe/lib/queries";
import { useEmailVerificationBlock, useRequiredHouseholdId, useSession } from "@/lib/session";
import { apiFieldErrors, validate, type FieldErrors } from "@/lib/validation";
import { CardsCard } from "@/modules/recipe/features/cards/components/CardsCard";
import {
  useCreateShoppingList,
  useDeleteShoppingList,
  useRenameShoppingList,
  useSetPrimaryShoppingList,
  useShoppingLists,
} from "./lib/queries";
import { ShoppingListPreviewCard } from "./components/ShoppingListPreviewCard";
import { orderShoppingListsForOverview } from "./lib/target";
import { WeekPlanPanel } from "./components/WeekPlanPanel";
import { BoughtHistoryPanel } from "./components/BoughtHistoryPanel";

/** A shopper counts as "active" for this long after their last check-off (R33). */
const SHOPPER_ACTIVE_WINDOW_MS = 15 * 60 * 1000;

export default function ShoppingListsPage() {
  const t = useT();
  const householdId = useRequiredHouseholdId();
  const { isOnline, user } = useSession();
  const unverified = useEmailVerificationBlock();
  const canManage = isOnline && unverified === undefined;
  const manageHint = unverified ?? (isOnline ? undefined : t("recipe.shopping.lists.offlineHint"));
  const lists = useShoppingLists(householdId);

  // Just enough of the bought feed to draw "{name} kauft gerade ein" (R33) — a
  // separate, tiny query from `BoughtHistoryPanel`'s own (which needs several day
  // buckets, not just the newest row): each fetches only what it draws.
  const latestBought = useQuery(boughtHistoryQuery(householdId, { limit: 1 }));

  const [createOpen, setCreateOpen] = useState(false);
  const [renaming, setRenaming] = useState<ShoppingList | null>(null);
  const [deleting, setDeleting] = useState<ShoppingList | null>(null);
  const toast = useToast();
  const setPrimary = useSetPrimaryShoppingList(householdId);
  function handleSetPrimary(list: ShoppingList, primary: boolean) {
    setPrimary.mutate(
      { listId: list.id, primary },
      {
        onSuccess: () => {
          if (primary) toast.success(t("recipe.shopping.lists.primarySet", { name: list.name }));
        },
        onError: (error) => toast.error(t("recipe.shopping.lists.primaryError"), errorMessage(error)),
      },
    );
  }

  const items = lists.data ?? [];
  const ordered = orderShoppingListsForOverview(householdId, items);

  const syncedAt = lists.dataUpdatedAt > 0 ? formatRelativeShort(new Date(lists.dataUpdatedAt).toISOString()) : null;
  const activeShopperRow = latestBought.data?.items[0];
  const activeShopperName =
    activeShopperRow &&
    activeShopperRow.boughtBy !== null &&
    activeShopperRow.boughtBy !== user?.id &&
    Date.now() - new Date(activeShopperRow.boughtAt).getTime() < SHOPPER_ACTIVE_WINDOW_MS
      ? activeShopperRow.boughtByName
      : null;

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        actions={
          <IconButton
            label={t("recipe.shopping.lists.create")}
            title={manageHint ?? t("recipe.shopping.lists.create")}
            icon={<ListPlus />}
            disabled={!canManage}
            onClick={() => setCreateOpen(true)}
          />
        }
      />

      {syncedAt ? (
        <p className="px-1 text-sm text-fg-muted">
          {t("recipe.shopping.lists.syncedRelative", { relative: syncedAt })}
          {activeShopperName ? <> · {t("recipe.shopping.lists.shopperActive", { name: activeShopperName })}</> : null}
        </p>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          {lists.isPending ? (
            <>
              <Skeleton className="h-28 rounded-card!" />
              <Skeleton className="h-28 rounded-card!" />
            </>
          ) : lists.isError ? (
            <ErrorState error={lists.error} onRetry={() => void lists.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<ShoppingBasket />}
              title={t("recipe.shopping.lists.empty.title")}
              description={t("recipe.shopping.lists.empty.description")}
              action={
                <Button onClick={() => setCreateOpen(true)} fullWidth disabled={!canManage}>
                  {t("recipe.shopping.lists.empty.action")}
                </Button>
              }
            />
          ) : (
            ordered.map((list) => (
              <ShoppingListPreviewCard
                key={list.id}
                list={list}
                householdId={householdId}
                canManage={canManage}
                manageHint={manageHint}
                onRename={setRenaming}
                onDelete={setDeleting}
                onSetPrimary={handleSetPrimary}
              />
            ))
          )}
          {/* None of these three is about the lists themselves (R44): they render, or not, whatever the lists do. */}
          {lists.isError ? null : (
            <WeekPlanPanel householdId={householdId} lists={items} listsLoading={lists.isPending} />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <CardsCard />
          <BoughtHistoryPanel householdId={householdId} />
        </div>
      </div>

      <CreateListDialog open={createOpen} onClose={() => setCreateOpen(false)} householdId={householdId} />
      <RenameListDialog list={renaming} onClose={() => setRenaming(null)} householdId={householdId} />
      <DeleteListDialog list={deleting} onClose={() => setDeleting(null)} householdId={householdId} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* dialogs                                                                    */
/* -------------------------------------------------------------------------- */

function CreateListDialog({
  open,
  onClose,
  householdId,
}: {
  open: boolean;
  onClose: () => void;
  householdId: string | null;
}) {
  const t = useT();
  const toast = useToast();
  const create = useCreateShoppingList(householdId);
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  const close = () => {
    setName("");
    setErrors({});
    onClose();
  };

  const submit = () => {
    const result = validate(CreateShoppingListRequestSchema, { name });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    create.mutate(result.data, {
      onSuccess: (list) => {
        toast.success(t("recipe.shopping.create.success", { name: list.name }));
        close();
      },
      onError: (error) => setErrors(apiFieldErrors(error)),
    });
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={t("recipe.shopping.create.title")}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            {t("recipe.shopping.action.cancel")}
          </Button>
          <Button onClick={submit} loading={create.isPending}>
            {t("recipe.shopping.action.create")}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Input
          label={t("recipe.shopping.list.name.label")}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t("recipe.shopping.list.name.placeholder")}
          error={errors.name}
          autoFocus
        />
      </form>
    </Dialog>
  );
}

function RenameListDialog({
  list,
  onClose,
  householdId,
}: {
  list: ShoppingList | null;
  onClose: () => void;
  householdId: string | null;
}) {
  const t = useT();
  const rename = useRenameShoppingList(householdId);
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  // Seeded from the row each time the dialog opens.
  const open = list !== null;
  const currentName = list?.name ?? "";
  const [seededFor, setSeededFor] = useState<string | null>(null);
  if (open && seededFor !== list.id) {
    setSeededFor(list.id);
    setName(currentName);
    setErrors({});
  }

  const submit = () => {
    if (!list) return;
    const result = validate(CreateShoppingListRequestSchema, { name });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    rename.mutate(
      { listId: list.id, name: result.data.name },
      { onSuccess: onClose, onError: (error) => setErrors(apiFieldErrors(error)) },
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("recipe.shopping.rename.title")}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("recipe.shopping.action.cancel")}
          </Button>
          <Button onClick={submit} loading={rename.isPending}>
            {t("recipe.shopping.action.save")}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Input
          label={t("recipe.shopping.list.name.label")}
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={errors.name}
          autoFocus
        />
      </form>
    </Dialog>
  );
}

function DeleteListDialog({
  list,
  onClose,
  householdId,
}: {
  list: ShoppingList | null;
  onClose: () => void;
  householdId: string | null;
}) {
  const t = useT();
  const toast = useToast();
  const remove = useDeleteShoppingList(householdId);

  return (
    <ConfirmDialog
      open={list !== null}
      onClose={onClose}
      title={t("recipe.shopping.delete.title")}
      description={
        list
          ? t("recipe.shopping.delete.confirmDescription", {
              name: list.name,
              itemCount: t("recipe.shopping.list.itemCount", { count: list.itemCount ?? 0 }),
            })
          : ""
      }
      confirmLabel={t("recipe.shopping.action.delete")}
      destructive
      onConfirm={async () => {
        if (!list) return;
        try {
          await remove.mutateAsync(list.id);
          toast.success(t("recipe.shopping.delete.success", { name: list.name }));
        } catch (error) {
          toast.error(t("recipe.shopping.delete.error"), errorMessage(error));
          // Rethrow so ConfirmDialog keeps itself open on failure.
          throw error;
        }
      }}
    />
  );
}
