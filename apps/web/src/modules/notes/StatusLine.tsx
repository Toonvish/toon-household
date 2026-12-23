import { useQuery } from "@tanstack/react-query";
import { useT } from "@/lib/i18n";
import { useActiveHousehold } from "@/lib/session";
import { notesQuery } from "@/modules/notes/lib/queries";

/** "6 Notizen, 2 angeheftet" on Alle Module. Shell-free (manifest graph). */
export function NotesStatusLine() {
  const t = useT();
  const { householdId } = useActiveHousehold();
  const { data } = useQuery({ ...notesQuery(householdId ?? ""), enabled: householdId !== null });
  if (!data) return null;
  const notes = data.items.filter((note) => !note.archived);
  if (notes.length === 0) return <>{t("notes.status.empty")}</>;
  const pinned = notes.filter((note) => note.pinned).length;
  const count = t("notes.status.count", { count: notes.length });
  return <>{pinned > 0 ? `${count}, ${t("notes.status.pinned", { count: pinned })}` : count}</>;
}
