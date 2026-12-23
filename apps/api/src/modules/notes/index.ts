/** The notes module's API manifest (SPEC §2, ADR 0022, `docs/modules/notes.md`): shared notes and check lists. */
import { Layer } from "effect";
import type { ApiModule } from "../types.ts";
import { type NotesServices, notesLayer } from "./layer.ts";
import { notesHouseholdApis, notesHouseholdHandlers, notesPublicApis, notesPublicHandlers } from "./routes/index.ts";
import { notesTables } from "./schema.ts";
import { seedNotesDemo } from "./seed.ts";

export const notesModule: ApiModule<NotesServices> = {
  id: "notes",
  householdApi: {
    get apis() {
      return notesHouseholdApis();
    },
    handlers: Layer.suspend(() => notesHouseholdHandlers()),
  },
  publicApi: {
    get apis() {
      return notesPublicApis();
    },
    handlers: Layer.suspend(() => notesPublicHandlers()),
  },
  schema: notesTables,
  layer: Layer.suspend(notesLayer),
  seedDemo: (context) => seedNotesDemo(context),
};
