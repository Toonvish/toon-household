/** Notiz oder Liste bearbeiten (`/notes/$noteId/edit`). */
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { useT } from "@/lib/i18n";
import { useRouteParam } from "@/lib/nav";
import { useCanMutate } from "@/lib/session";
import { NoteEditForm } from "@/modules/notes/components/NoteEditForm";
import { NotePlaceholder } from "@/modules/notes/components/NotePlaceholder";
import { useNotes, useUpdateNote } from "@/modules/notes/lib/queries";

export function EditNotePage() {
  const t = useT();
  const noteId = useRouteParam("noteId") ?? "";
  const { householdId, query } = useNotes();
  const { reason } = useCanMutate();
  const update = useUpdateNote(householdId, noteId);
  const note = query.data?.items.find((entry) => entry.id === noteId);
  const target = { to: "/notes/$noteId", params: { noteId } };
  const header = {
    title: t(note?.kind === "list" ? "notes.form.editList" : "notes.form.editText"),
    back: { ...target, label: t("notes.common.back") },
  };
  if (!note) {
    return (
      <NotePlaceholder
        header={header}
        isPending={query.isPending}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }
  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader {...header} />
      <NoteEditForm key={note.id} loaded={note} update={update} reason={reason} target={target} />
    </div>
  );
}
