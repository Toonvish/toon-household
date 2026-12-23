/**
 * The notes module's requests (docs/API.md "Notes module") on the core helpers of `@/lib/api`; every write but the delete
 * answers the whole note. The exported functions are `Promise` facades over `runPromise`.
 */
import {
  NoteListResponseSchema,
  NoteSchema,
  ShareLinkResponseSchema,
  SharedNoteSchema,
  type CreateNoteRequest,
  type Note,
  type ShareLinkResponse,
  type SharedNote,
  type UpdateNoteRequest,
  type UpdateSharedNoteRequest,
} from "@toon/shared";
import { getJson, seg, sendJson, sendVoid } from "@/lib/api";
import { runPromise } from "@/lib/runtime";

function path(householdId: string, ...segments: string[]): string {
  return `/api/households/${seg(householdId)}/${["notes", "entries", ...segments].join("/")}`;
}

/** Behind a share link (ADR 0023): no household and no session, the token is the credential. */
function sharedPath(token: string, ...segments: string[]): string {
  return `/api/${["notes", "shared", seg(token), ...segments].join("/")}`;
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
  fetchNoteShare: (householdId: string, noteId: string) =>
    getJson(ShareLinkResponseSchema, path(householdId, seg(noteId), "share")),
  shareNote: (householdId: string, noteId: string) =>
    sendJson("POST", ShareLinkResponseSchema, path(householdId, seg(noteId), "share")),
  unshareNote: (householdId: string, noteId: string) => sendVoid("DELETE", path(householdId, seg(noteId), "share")),
  fetchSharedNote: (token: string) => getJson(SharedNoteSchema, sharedPath(token)),
  updateSharedNote: (token: string, body: UpdateSharedNoteRequest) =>
    sendJson("PATCH", SharedNoteSchema, sharedPath(token), body),
  addSharedNoteItems: (token: string, items: string[]) =>
    sendJson("POST", SharedNoteSchema, sharedPath(token, "items"), { items }),
  setSharedNoteItemDone: (token: string, itemId: string, done: boolean) =>
    sendJson("PATCH", SharedNoteSchema, sharedPath(token, "items", seg(itemId)), { done }),
  uncheckSharedNote: (token: string) => sendJson("POST", SharedNoteSchema, sharedPath(token, "uncheck")),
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
export function shareNote(householdId: string, noteId: string): Promise<ShareLinkResponse> {
  return runPromise(NotesApi.shareNote(householdId, noteId));
}
export function unshareNote(householdId: string, noteId: string): Promise<void> {
  return runPromise(NotesApi.unshareNote(householdId, noteId));
}
export function updateSharedNote(token: string, body: UpdateSharedNoteRequest): Promise<SharedNote> {
  return runPromise(NotesApi.updateSharedNote(token, body));
}
export function addSharedNoteItems(token: string, items: string[]): Promise<SharedNote> {
  return runPromise(NotesApi.addSharedNoteItems(token, items));
}
export function setSharedNoteItemDone(token: string, itemId: string, done: boolean): Promise<SharedNote> {
  return runPromise(NotesApi.setSharedNoteItemDone(token, itemId, done));
}
export function uncheckSharedNote(token: string): Promise<SharedNote> {
  return runPromise(NotesApi.uncheckSharedNote(token));
}
