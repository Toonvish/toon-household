import type { AnyHttpApi } from "../../types.ts";
import { NotesApi } from "./notes.api.ts";
import { notesHandlers } from "./notes.ts";

/** The notes module's household APIs, read lazily by the manifest (the import cycle, CLAUDE.md). */
export function notesHouseholdApis(): ReadonlyArray<AnyHttpApi> {
  return [NotesApi];
}

/** The handlers of every group of `notesHouseholdApis()`. */
export function notesHouseholdHandlers() {
  return notesHandlers;
}
