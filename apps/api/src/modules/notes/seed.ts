/** The notes module's demo content for `bun run seed`; idempotent (a household with any note is left alone), not enabled here. */
import { eq } from "drizzle-orm";
import { Clock, Console, Effect } from "effect";
import { Database } from "../../db/database.ts";
import type { SeedDemoContext } from "../types.ts";
import { type NotesNoteRow, notesItems, notesNotes } from "./schema.ts";

/** An entry with a trailing `✓` is ticked. */
const NOTES: ReadonlyArray<{ title: string; pinned?: boolean; body?: string; items?: readonly string[] }> = [
  {
    title: "Packliste Skiurlaub",
    pinned: true,
    items: ["Skihelme ✓", "Handschuhe ✓", "Skipässe ✓", "Ladegeräte", "Reiseapotheke", "Spiele für abends"],
  },
  {
    title: "Für den Babysitter",
    pinned: true,
    body: "Schlafenszeit 19:30.\nFencheltee steht links im Schrank.\nNachtlicht an lassen.",
  },
  { title: "Wo ist was?", body: "Sicherungskasten: Flur, hinter dem Bild.\nHauptwasserhahn: Keller rechts." },
  { title: "Filme für Regentage", items: ["Paddington", "Das wandelnde Schloss", "Oben ✓"] },
];

export const seedNotesDemo = Effect.fn("notes.seedDemo")(function* ({ householdId }: SeedDemoContext) {
  const database = yield* Database;
  const present = yield* database.use((db) =>
    db.select({ id: notesNotes.id }).from(notesNotes).where(eq(notesNotes.householdId, householdId)).limit(1),
  );
  if (present.length > 0) {
    yield* Console.log("[seed] notes demo already present");
    return;
  }
  const now = yield* Clock.currentTimeMillis;
  yield* database.transaction(
    Effect.gen(function* () {
      for (const [index, note] of NOTES.entries()) {
        const row: NotesNoteRow = {
          id: crypto.randomUUID(),
          householdId,
          kind: note.items === undefined ? "text" : "list",
          title: note.title,
          body: note.body ?? "",
          pinned: note.pinned ?? false,
          archived: false,
          createdAt: now - index,
          updatedAt: now - index,
        };
        yield* database.use((db) => db.insert(notesNotes).values(row));
        const items = (note.items ?? []).map((entry, position) => ({
          id: crypto.randomUUID(),
          noteId: row.id,
          text: entry.replace(/ ✓$/, ""),
          done: entry.endsWith(" ✓"),
          position,
        }));
        if (items.length > 0) yield* database.use((db) => db.insert(notesItems).values(items));
      }
    }),
  );
  yield* Console.log(`[seed] notes demo: ${NOTES.length} notes`);
});
