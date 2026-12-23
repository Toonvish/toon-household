/**
 * One persisted read under `["toon","household",<id>,"notes","entries"]`; writes are online only (`@/lib/online-write`).
 * A tick is optimistic. Ticks run one after the other (`scope`) and only the last one refetches, or a refetch between two
 * quick taps would show the second box open again for a moment.
 */
import { queryOptions, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { CreateNoteRequest, Note, NoteListResponse, UpdateNoteRequest } from "@toon/shared";
import { useToast } from "@/components/ui/Toast";
import { useOfflineGuard, useOnlineMutation } from "@/lib/online-write";
import { STALE_TIME } from "@/lib/queries";
import { runPromise } from "@/lib/runtime";
import { useRequiredHouseholdId } from "@/lib/session";
import { NotesApi, addNoteItems, createNote, deleteNote, setNoteItemDone, uncheckNote, updateNote } from "./api";

export const notesKeys = {
  all: (householdId: string) => ["toon", "household", householdId, "notes"] as const,
  entries: (householdId: string) => ["toon", "household", householdId, "notes", "entries"] as const,
};

export const notesQuery = (householdId: string) =>
  queryOptions({
    queryKey: notesKeys.entries(householdId),
    queryFn: ({ signal }) => runPromise(NotesApi.fetchNotes(householdId), { signal }),
    staleTime: STALE_TIME.list,
    networkMode: "offlineFirst",
  });

export function useNotes() {
  const householdId = useRequiredHouseholdId();
  return { householdId, query: useQuery(notesQuery(householdId)) };
}

export const useCreateNote = (householdId: string) =>
  useOnlineMutation((body: CreateNoteRequest) => createNote(householdId, body), notesKeys.all(householdId));

export const useUpdateNote = (householdId: string, noteId: string) =>
  useOnlineMutation((body: UpdateNoteRequest) => updateNote(householdId, noteId, body), notesKeys.all(householdId));

export const useDeleteNote = (householdId: string) =>
  useOnlineMutation((noteId: string) => deleteNote(householdId, noteId), notesKeys.all(householdId));

export const useAddNoteItems = (householdId: string, noteId: string) =>
  useOnlineMutation((items: string[]) => addNoteItems(householdId, noteId, items), notesKeys.all(householdId));

export const useUncheckNote = (householdId: string, noteId: string) =>
  useOnlineMutation(() => uncheckNote(householdId, noteId), notesKeys.all(householdId));

/** The cached note with one entry's tick changed. */
export function withItemDone(note: Note, itemId: string, done: boolean): Note {
  return { ...note, items: note.items.map((item) => (item.id === itemId ? { ...item, done } : item)) };
}

export function applyItemDone(
  queryClient: QueryClient,
  householdId: string,
  change: { noteId: string; itemId: string; done: boolean },
): void {
  queryClient.setQueryData<NoteListResponse>(
    notesKeys.entries(householdId),
    (data) =>
      data && {
        items: data.items.map((note) =>
          note.id === change.noteId ? withItemDone(note, change.itemId, change.done) : note,
        ),
      },
  );
}

export function useSetNoteItemDone(householdId: string, noteId: string) {
  const queryClient = useQueryClient();
  const guard = useOfflineGuard();
  const toast = useToast();
  const mutationKey = [...notesKeys.all(householdId), "tick"];
  const mutation = useMutation({
    mutationKey,
    scope: { id: mutationKey.join(":") },
    mutationFn: (vars: { itemId: string; done: boolean }) =>
      setNoteItemDone(householdId, noteId, vars.itemId, vars.done),
    networkMode: "always",
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey: notesKeys.all(householdId) });
      applyItemDone(queryClient, householdId, { noteId, ...vars });
    },
    onError: (error, vars) => {
      applyItemDone(queryClient, householdId, { noteId, itemId: vars.itemId, done: !vars.done });
      toast.fromError(error);
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey }) > 1) return;
      return queryClient.invalidateQueries({ queryKey: notesKeys.all(householdId) });
    },
  });
  return (itemId: string, done: boolean): void => {
    if (guard()) mutation.mutate({ itemId, done });
  };
}
