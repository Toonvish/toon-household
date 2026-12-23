import { Notes } from "./services/notes.service.ts";

/** Every service the notes module provides (`src/modules/index.ts` `ModuleServices`). */
export type NotesServices = Notes;

export function notesLayer() {
  return Notes.layer;
}
