import { Layer } from "effect";
import type { AnyHttpApi } from "../../types.ts";
import { NotesApi } from "./notes.api.ts";
import { notesHandlers } from "./notes.ts";
import { NotesShareApi, NotesSharedApi } from "./share.api.ts";
import { notesShareHandlers, notesSharedHandlers } from "./share.ts";

/** The notes module's household APIs, read lazily by the manifest (the import cycle, CLAUDE.md). */
export function notesHouseholdApis(): ReadonlyArray<AnyHttpApi> {
  return [NotesApi, NotesShareApi];
}

/** The handlers of every group of `notesHouseholdApis()`. */
export function notesHouseholdHandlers() {
  return Layer.mergeAll(notesHandlers, notesShareHandlers);
}

/** What a share link opens, without a session (ADR 0023). */
export function notesPublicApis(): ReadonlyArray<AnyHttpApi> {
  return [NotesSharedApi];
}

/** The handlers of `notesPublicApis()`. */
export function notesPublicHandlers() {
  return notesSharedHandlers;
}
