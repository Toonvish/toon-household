/**
 * One persisted read under `["toon","household",<id>,"notes","entries"]`; writes are online only (`@/lib/online-write`).
 * A tick is optimistic (`./ticks`).
 */
import { queryOptions, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { CreateNoteRequest, Note, NoteListResponse, UpdateNoteRequest } from "@toon/shared";
import type { ShareLinkSource } from "@/components/share/ShareLinkDialog";
import { useOnlineMutation } from "@/lib/online-write";
import { STALE_TIME } from "@/lib/queries";
import { runPromise } from "@/lib/runtime";
import { useRequiredHouseholdId } from "@/lib/session";
import {
  NotesApi,
  addNoteItems,
  createNote,
  deleteNote,
  setNoteItemDone,
  shareNote,
  uncheckNote,
  unshareNote,
  updateNote,
} from "./api";
import { LIVE_INTERVAL_MS, unlessTicking, useNoteTicks } from "./ticks";

export const notesKeys = {
  all: (householdId: string) => ["toon", "household", householdId, "notes"] as const,
  entries: (householdId: string) => ["toon", "household", householdId, "notes", "entries"] as const,
};

export const notesQuery = (householdId: string) =>
  queryOptions({
    queryKey: notesKeys.entries(householdId),
    queryFn: ({ signal, client, queryKey }) =>
      unlessTicking(
        client,
        queryKey,
        [...notesKeys.all(householdId), "tick"],
        runPromise(NotesApi.fetchNotes(householdId), { signal }),
      ),
    staleTime: STALE_TIME.list,
    networkMode: "offlineFirst",
  });

/** `liveNoteId`: the note on the screen. While it is shared, somebody outside may be writing: it is asked again and again. */
export function useNotes({ liveNoteId }: { liveNoteId?: string } = {}) {
  const householdId = useRequiredHouseholdId();
  const query = useQuery({
    ...notesQuery(householdId),
    refetchInterval: ({ state }) =>
      state.data?.items.some((note) => note.id === liveNoteId && note.shared) ? LIVE_INTERVAL_MS : false,
  });
  return { householdId, query };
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
export function withItemDone<T extends Pick<Note, "items">>(note: T, itemId: string, done: boolean): T {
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
  const queryKey = notesKeys.all(householdId);
  return useNoteTicks({
    queryKey,
    mutationKey: [...queryKey, "tick"],
    send: (itemId, done) => setNoteItemDone(householdId, noteId, itemId, done),
    apply: (itemId, done) => applyItemDone(queryClient, householdId, { noteId, itemId, done }),
  });
}

/** What {@link ShareLinkDialog} needs to know about this note's link (ADR 0023). */
export function noteShareSource(householdId: string, noteId: string): ShareLinkSource {
  return {
    queryKey: [...notesKeys.all(householdId), "share", noteId],
    load: (signal) => runPromise(NotesApi.fetchNoteShare(householdId, noteId), { signal }),
    create: () => shareNote(householdId, noteId),
    end: () => unshareNote(householdId, noteId),
    // The note itself says whether it is shared.
    invalidateKey: notesKeys.all(householdId),
  };
}
