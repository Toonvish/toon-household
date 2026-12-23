/**
 * Writes of a module without an outbox (calendar, contracts, notes, pantry): online only. Offline they send nothing and say
 * so; they are never paused into a queue nobody would persist. The offline outboxes are recipe's shopping list and
 * finance's capture (SPEC D9).
 */
import { onlineManager, useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useCallback } from "react";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/lib/i18n";

/** Whether such a write may be sent now. The argument is the test seam; the app reads `onlineManager`. */
export function canWriteNow(isOnline: boolean = onlineManager.isOnline()): boolean {
  return isOnline;
}

/** `() => boolean`: true when online; when offline it shows the core offline toast and answers false. */
export function useOfflineGuard(): () => boolean {
  const toast = useToast();
  const t = useT();
  return useCallback(() => {
    if (canWriteNow()) return true;
    toast.toast({ title: t("common.session.offlineSaveBlocked"), variant: "warning" });
    return false;
  }, [toast, t]);
}

export interface MutateCallbacks<TData> {
  onSuccess?: (data: TData) => void;
  onError?: (error: unknown) => void;
  onSettled?: () => void;
}

/** A guarded mutation with `networkMode: "always"` that invalidates `invalidateKey` when it settles. */
export function useOnlineMutation<TVars, TData>(mutationFn: (vars: TVars) => Promise<TData>, invalidateKey: QueryKey) {
  const queryClient = useQueryClient();
  const guard = useOfflineGuard();
  const mutation = useMutation<TData, unknown, TVars>({
    mutationFn,
    networkMode: "always",
    onSettled: () => queryClient.invalidateQueries({ queryKey: invalidateKey }),
  });
  const mutate = (vars: TVars, callbacks: MutateCallbacks<TData> = {}): void => {
    if (!guard()) return;
    mutation.mutate(vars, callbacks);
  };
  return { ...mutation, mutate };
}
