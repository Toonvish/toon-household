/**
 * The notes module's line on Heute: the pinned list somebody works on. In the manifest's STATIC import graph: no registry,
 * no shell, no screen.
 */
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ListChecks } from "lucide-react";
import type { ReactElement } from "react";
import { AppLink } from "@/lib/nav";
import { useActiveHousehold } from "@/lib/session";
import { listSummary, todayList } from "@/modules/notes/lib/display";
import { notesQuery } from "@/modules/notes/lib/queries";

export function PinnedListBlock(): ReactElement | null {
  const { householdId } = useActiveHousehold();
  const { data } = useQuery({ ...notesQuery(householdId ?? ""), enabled: householdId !== null });
  const note = data ? todayList(data.items) : null;
  if (!note) return null;
  return (
    <AppLink
      to="/notes/$noteId"
      params={{ noteId: note.id }}
      className="flex min-h-19 flex-1 items-center gap-3.5 rounded-block bg-tone-soft px-4.5 py-3.5 text-tone-soft-fg"
    >
      <ListChecks aria-hidden="true" className="size-6.5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{note.title}</span>
        <span className="block text-sm">{listSummary(note)}</span>
      </span>
      <ChevronRight aria-hidden="true" className="size-5.5 shrink-0" />
    </AppLink>
  );
}
