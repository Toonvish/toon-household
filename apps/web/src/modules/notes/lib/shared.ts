/**
 * The note behind a share link (ADR 0023): `["toon","shared","notes",<token>]`, never persisted. It is asked again every few
 * seconds while it is on the screen, because several people may have it open.
 */
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SharedNote, UpdateSharedNoteRequest } from "@toon/shared";
import { isApiError } from "@/lib/api-client";
import { useOnlineMutation } from "@/lib/online-write";
import { runPromise } from "@/lib/runtime";
import { NotesApi, addSharedNoteItems, setSharedNoteItemDone, uncheckSharedNote, updateSharedNote } from "./api";
import { withItemDone } from "./queries";
import { LIVE_INTERVAL_MS, unlessTicking, useNoteTicks } from "./ticks";

export const sharedNoteKey = (token: string) => ["toon", "shared", "notes", token] as const;

export const sharedNoteQuery = (token: string) =>
  queryOptions({
    queryKey: sharedNoteKey(token),
    queryFn: ({ signal, client, queryKey }) =>
      unlessTicking(
        client,
        queryKey,
        [...sharedNoteKey(token), "tick"],
        runPromise(NotesApi.fetchSharedNote(token), { signal }),
      ),
    refetchInterval: ({ state }) => (linkEnded(state.error) ? false : LIVE_INTERVAL_MS),
  });

/** The link was ended, the note deleted, or the address is wrong: the server does not say which. */
export function linkEnded(error: unknown): boolean {
  return isApiError(error) && error.isNotFound;
}

export const useSharedNote = (token: string) => useQuery(sharedNoteQuery(token));

export const useUpdateSharedNote = (token: string) =>
  useOnlineMutation((body: UpdateSharedNoteRequest) => updateSharedNote(token, body), sharedNoteKey(token));

export const useAddSharedNoteItems = (token: string) =>
  useOnlineMutation((items: string[]) => addSharedNoteItems(token, items), sharedNoteKey(token));

export const useUncheckSharedNote = (token: string) =>
  useOnlineMutation((_: void) => uncheckSharedNote(token), sharedNoteKey(token));

export function useSetSharedNoteItemDone(token: string) {
  const queryClient = useQueryClient();
  const queryKey = sharedNoteKey(token);
  return useNoteTicks({
    queryKey,
    mutationKey: [...queryKey, "tick"],
    send: (itemId, done) => setSharedNoteItemDone(token, itemId, done),
    apply: (itemId, done) =>
      queryClient.setQueryData<SharedNote>(queryKey, (note) => note && withItemDone(note, itemId, done)),
  });
}
