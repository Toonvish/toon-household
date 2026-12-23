/**
 * Ticking an entry, for the household's list and the shared one (ADR 0023). A tick is optimistic. Ticks run one after the
 * other (`scope`) and only the last one refetches, or a refetch between two quick taps would show the second box open again
 * for a moment; {@link unlessTicking} holds the same for the reads that poll.
 */
import { useMutation, useQueryClient, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { useToast } from "@/components/ui/Toast";
import { useOfflineGuard } from "@/lib/online-write";

/** How often a shared note on the screen is asked for other people's changes. */
export const LIVE_INTERVAL_MS = 5_000;

/** The answer of a read, or what is on the screen when a tick was made while the read was on its way. */
export async function unlessTicking<T>(
  client: QueryClient,
  queryKey: QueryKey,
  mutationKey: QueryKey,
  read: Promise<T>,
): Promise<T> {
  const fresh = await read;
  return client.isMutating({ mutationKey }) > 0 ? (client.getQueryData<T>(queryKey) ?? fresh) : fresh;
}

export interface NoteTicks {
  /** What a tick changes: refetched after the last one. */
  queryKey: QueryKey;
  mutationKey: QueryKey;
  send: (itemId: string, done: boolean) => Promise<unknown>;
  /** The optimistic change of the cache. */
  apply: (itemId: string, done: boolean) => void;
}

export function useNoteTicks({ queryKey, mutationKey, send, apply }: NoteTicks) {
  const queryClient = useQueryClient();
  const guard = useOfflineGuard();
  const toast = useToast();
  const mutation = useMutation({
    mutationKey,
    scope: { id: mutationKey.join(":") },
    mutationFn: ({ itemId, done }: { itemId: string; done: boolean }) => send(itemId, done),
    networkMode: "always",
    onMutate: async ({ itemId, done }) => {
      await queryClient.cancelQueries({ queryKey });
      apply(itemId, done);
    },
    onError: (error, { itemId, done }) => {
      apply(itemId, !done);
      toast.fromError(error);
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey }) > 1) return;
      // Not awaited: this tick must be over when the answer arrives, or `unlessTicking` would throw it away.
      void queryClient.invalidateQueries({ queryKey });
    },
  });
  return (itemId: string, done: boolean): void => {
    if (guard()) mutation.mutate({ itemId, done });
  };
}
