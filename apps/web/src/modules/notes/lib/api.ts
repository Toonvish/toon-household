/**
 * The notes module's requests (docs/API.md "Notes module") on the core helpers of `@/lib/api`; every write but the delete
 * answers the whole note. The exported functions are `Promise` facades over `runPromise`.
 */
import {
  NoteListResponseSchema,
  NoteSchema,
  type CreateNoteRequest,
  type Note,
  type UpdateNoteRequest,
} from "@toon/shared";
import { getJson, seg, sendJson, sendVoid } from "@/lib/api";
import { runPromise } from "@/lib/runtime";

function path(householdId: string, ...segments: string[]): string {
  return `/api/households/${seg(householdId)}/${["notes", "entries", ...segments].join("/")}`;
}

export const NotesApi = {
  fetchNotes: (householdId: string) => getJson(NoteListResponseSchema, path(householdId)),
  createNote: (householdId: string, body: CreateNoteRequest) => sendJson("POST", NoteSchema, path(householdId), body),
  updateNote: (householdId: string, noteId: string, body: UpdateNoteRequest) =>
    sendJson("PATCH", NoteSchema, path(householdId, seg(noteId)), body),
  deleteNote: (householdId: string, noteId: string) => sendVoid("DELETE", path(householdId, seg(noteId))),
  addNoteItems: (householdId: string, noteId: string, items: string[]) =>
    sendJson("POST", NoteSchema, path(householdId, seg(noteId), "items"), { items }),
  setNoteItemDone: (householdId: string, noteId: string, itemId: string, done: boolean) =>
    sendJson("PATCH", NoteSchema, path(householdId, seg(noteId), "items", seg(itemId)), { done }),
  uncheckNote: (householdId: string, noteId: string) =>
    sendJson("POST", NoteSchema, path(householdId, seg(noteId), "uncheck")),
} as const;

export function createNote(householdId: string, body: CreateNoteRequest): Promise<Note> {
  return runPromise(NotesApi.createNote(householdId, body));
}
export function updateNote(householdId: string, noteId: string, body: UpdateNoteRequest): Promise<Note> {
  return runPromise(NotesApi.updateNote(householdId, noteId, body));
}
export function deleteNote(householdId: string, noteId: string): Promise<void> {
  return runPromise(NotesApi.deleteNote(householdId, noteId));
}
export function addNoteItems(householdId: string, noteId: string, items: string[]): Promise<Note> {
  return runPromise(NotesApi.addNoteItems(householdId, noteId, items));
}
export function setNoteItemDone(householdId: string, noteId: string, itemId: string, done: boolean): Promise<Note> {
  return runPromise(NotesApi.setNoteItemDone(householdId, noteId, itemId, done));
}
export function uncheckNote(householdId: string, noteId: string): Promise<Note> {
  return runPromise(NotesApi.uncheckNote(householdId, noteId));
}
