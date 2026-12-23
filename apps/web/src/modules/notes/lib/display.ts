import type { Note } from "@toon/shared";
import { translate } from "@/lib/i18n";

export function openItems(note: Pick<Note, "items">): number {
  return note.items.filter((item) => !item.done).length;
}

/** "4 von 9 offen", "alles erledigt", "noch leer". */
export function listSummary(note: Pick<Note, "items">): string {
  const total = note.items.length;
  const open = openItems(note);
  if (total === 0) return translate("notes.common.emptyList");
  return open === 0 ? translate("notes.common.allDone") : translate("notes.common.open", { open, total });
}

/** What Heute shows: the pinned list somebody changed last, as long as something on it is open. */
export function todayList<T extends Pick<Note, "kind" | "pinned" | "archived" | "items" | "updatedAt">>(
  notes: readonly T[],
): T | null {
  const lists = notes.filter((note) => note.kind === "list" && note.pinned && !note.archived && openItems(note) > 0);
  return lists.reduce<T | null>((last, note) => (last === null || note.updatedAt > last.updatedAt ? note : last), null);
}
