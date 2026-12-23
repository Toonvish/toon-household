/**
 * One persisted read under `["toon","household",<id>,"pantry","items"]`; writes are online only (`@/lib/online-write`).
 * The steps of − and + are optimistic: they run one after the other (`scope`), and only the last of a quick series
 * refetches, or the number would jump back between two taps.
 */
import { queryOptions, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  pantryQuantityAfter,
  todayPlanDate,
  type CreatePantryItemRequest,
  type PantryItem,
  type PantryItemListResponse,
  type UpdatePantryItemRequest,
} from "@toon/shared";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/lib/i18n";
import { useOfflineGuard, useOnlineMutation } from "@/lib/online-write";
import { STALE_TIME } from "@/lib/queries";
import { runPromise } from "@/lib/runtime";
import { useRequiredHouseholdId } from "@/lib/session";
import { PantryApi, adjustItem, createItem, deleteItem, finishItem, updateItem } from "./api";

export const pantryKeys = {
  all: (householdId: string) => ["toon", "household", householdId, "pantry"] as const,
  items: (householdId: string) => ["toon", "household", householdId, "pantry", "items"] as const,
};

export const pantryItemsQuery = (householdId: string) =>
  queryOptions({
    queryKey: pantryKeys.items(householdId),
    queryFn: ({ signal }) => runPromise(PantryApi.fetchItems(householdId), { signal }),
    staleTime: STALE_TIME.list,
    networkMode: "offlineFirst",
  });

/** What every screen of the module needs; `today` is the device's, read on every render. */
export function usePantry() {
  const householdId = useRequiredHouseholdId();
  return { householdId, today: todayPlanDate(), query: useQuery(pantryItemsQuery(householdId)) };
}

export const useCreateItem = (householdId: string) =>
  useOnlineMutation((body: CreatePantryItemRequest) => createItem(householdId, body), pantryKeys.all(householdId));

export const useUpdateItem = (householdId: string) =>
  useOnlineMutation(
    (vars: { id: string; body: UpdatePantryItemRequest }) => updateItem(householdId, vars.id, vars.body),
    pantryKeys.all(householdId),
  );

export const useDeleteItem = (householdId: string) =>
  useOnlineMutation((itemId: string) => deleteItem(householdId, itemId), pantryKeys.all(householdId));

/** The cached stock after a step; what reaches 0 leaves the list unless it should always be there (the server's rule). */
export function applyStep(items: readonly PantryItem[], itemId: string, delta: number): PantryItem[] {
  return items.flatMap((item) => {
    if (item.id !== itemId) return [item];
    const quantity = pantryQuantityAfter(item.quantity, delta);
    if (quantity > 0) return [{ ...item, quantity }];
    return item.minQuantity === null ? [] : [{ ...item, quantity: 0, bestBefore: null, storedOn: null }];
  });
}

function setItems(queryClient: QueryClient, householdId: string, change: (items: PantryItem[]) => PantryItem[]) {
  queryClient.setQueryData<PantryItemListResponse>(
    pantryKeys.items(householdId),
    (data) => data && { items: change(data.items) },
  );
}

/**
 * Taking from the stock and putting into it. When the last of something goes, a toast offers to undo it: the entry is
 * written again as it was before the step.
 */
export function useStock(householdId: string) {
  const t = useT();
  const queryClient = useQueryClient();
  const guard = useOfflineGuard();
  const toast = useToast();
  const create = useCreateItem(householdId);
  const update = useUpdateItem(householdId);
  const onError = (error: unknown) => toast.fromError(error);

  function restore(before: PantryItem) {
    const { id, createdAt: _createdAt, updatedAt: _updatedAt, ...body } = before;
    if (before.minQuantity === null) create.mutate(body, { onError });
    else update.mutate({ id, body }, { onError });
  }

  const mutationKey = [...pantryKeys.all(householdId), "step"];
  const mutation = useMutation({
    mutationKey,
    scope: { id: mutationKey.join(":") },
    mutationFn: ({ item, delta }: { item: PantryItem; delta: number | "all" }) =>
      delta === "all" ? finishItem(householdId, item.id) : adjustItem(householdId, item.id, delta),
    networkMode: "always",
    onMutate: async ({ item, delta }) => {
      await queryClient.cancelQueries({ queryKey: pantryKeys.all(householdId) });
      setItems(queryClient, householdId, (items) =>
        applyStep(items, item.id, delta === "all" ? -item.quantity : delta),
      );
    },
    onSuccess: ({ item: after }, { item: before }) => {
      if (after !== null && after.quantity > 0) return;
      toast.toast({
        title: t("pantry.stock.usedUpToast", { name: before.name }),
        variant: "success",
        action: { label: t("pantry.common.undo"), onClick: () => restore(before) },
      });
    },
    onError,
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey }) > 1) return;
      return queryClient.invalidateQueries({ queryKey: pantryKeys.all(householdId) });
    },
  });

  return {
    step: (item: PantryItem, delta: number): void => {
      if (guard()) mutation.mutate({ item, delta });
    },
    finish: (item: PantryItem): void => {
      if (guard()) mutation.mutate({ item, delta: "all" });
    },
  };
}
