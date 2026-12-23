/** One note (`/notes/$noteId`): a text to read, or a list to tick off with the open entries first. */
import { Archive, ArchiveRestore, Link2, Pencil, Pin, PinOff, Share2, Trash2 } from "lucide-react";
import { useState } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { ShareLinkDialog } from "@/components/share/ShareLinkDialog";
import { ActionMenu, Badge, ConfirmDialog, IconButton, useToast } from "@/components/ui";
import { iconButtonClasses } from "@/components/ui/IconButton";
import { useT } from "@/lib/i18n";
import { AppLink, useAppNavigate, useRouteParam } from "@/lib/nav";
import { useCanMutate } from "@/lib/session";
import { NoteCheckList, NoteText, type NoteEditor } from "@/modules/notes/components/NoteContent";
import { NotePlaceholder } from "@/modules/notes/components/NotePlaceholder";
import {
  useAddNoteItems,
  noteShareSource,
  useDeleteNote,
  useNotes,
  useSetNoteItemDone,
  useUncheckNote,
  useUpdateNote,
} from "@/modules/notes/lib/queries";

export function NotePage() {
  const t = useT();
  const toast = useToast();
  const navigate = useAppNavigate();
  const noteId = useRouteParam("noteId") ?? "";
  const { householdId, query } = useNotes({ liveNoteId: noteId });
  const { canMutate, reason } = useCanMutate();
  const setDone = useSetNoteItemDone(householdId, noteId);
  const uncheckAll = useUncheckNote(householdId, noteId);
  const addItems = useAddNoteItems(householdId, noteId);
  const update = useUpdateNote(householdId, noteId);
  const remove = useDeleteNote(householdId);
  const [confirming, setConfirming] = useState(false);
  const [sharing, setSharing] = useState(false);
  const note = query.data?.items.find((entry) => entry.id === noteId);
  const home = note?.archived ? "/notes/archive" : "/notes";
  const back = { to: home, label: t("notes.common.back") };

  if (!note) {
    return (
      <NotePlaceholder
        header={{ title: t("notes.create.text"), back }}
        isPending={query.isPending || remove.isPending || remove.isSuccess}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const onError = (error: unknown) => toast.fromError(error);
  const editor: NoteEditor = { canWrite: canMutate, reason, setDone, uncheckAll, addItems };

  function setArchived(archived: boolean) {
    update.mutate(
      { archived },
      {
        onSuccess: () =>
          toast.toast({
            title: t(archived ? "notes.note.archivedToast" : "notes.note.restoredToast"),
            variant: "success",
            action: { label: t("notes.note.undo"), onClick: () => update.mutate({ archived: !archived }, { onError }) },
          }),
        onError,
      },
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader
        title={note.title}
        back={back}
        actions={
          <>
            <IconButton
              label={t(note.pinned ? "notes.note.unpin" : "notes.note.pin")}
              icon={note.pinned ? <PinOff /> : <Pin />}
              disabled={!canMutate || update.isPending}
              onClick={() => update.mutate({ pinned: !note.pinned }, { onError })}
            />
            <AppLink
              to="/notes/$noteId/edit"
              params={{ noteId }}
              className={iconButtonClasses()}
              aria-label={t("notes.common.edit")}
              title={t("notes.common.edit")}
            >
              <Pencil aria-hidden="true" />
            </AppLink>
            <ActionMenu
              triggerVariant="ghost"
              title={note.title}
              items={[
                { label: t("notes.share.action"), icon: <Share2 />, onSelect: () => setSharing(true) },
                {
                  label: t(note.archived ? "notes.note.restore" : "notes.note.archive"),
                  icon: note.archived ? <ArchiveRestore /> : <Archive />,
                  disabled: !canMutate,
                  onSelect: () => setArchived(!note.archived),
                },
                {
                  label: t("notes.common.delete"),
                  icon: <Trash2 />,
                  variant: "danger",
                  disabled: !canMutate,
                  onSelect: () => setConfirming(true),
                },
              ]}
            />
          </>
        }
      />
      {note.archived || note.shared ? (
        <div className="flex flex-wrap items-center gap-2 px-1">
          {note.archived ? <Badge>{t("notes.note.archived")}</Badge> : null}
          {note.shared ? (
            <button
              type="button"
              onClick={() => setSharing(true)}
              className="flex min-h-11 items-center gap-2 text-left text-sm font-semibold text-brand-text focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Link2 aria-hidden="true" className="size-4.5 shrink-0" />
              {t("notes.share.active")}
            </button>
          ) : null}
        </div>
      ) : null}
      {note.kind === "list" ? (
        <NoteCheckList note={note} editor={editor} closed={note.archived} />
      ) : (
        <NoteText note={note} />
      )}
      <ShareLinkDialog
        open={sharing}
        onClose={() => setSharing(false)}
        name={note.title}
        description={t(note.kind === "list" ? "notes.share.aboutList" : "notes.share.aboutText")}
        source={noteShareSource(householdId, noteId)}
      />
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => remove.mutate(noteId, { onSuccess: () => navigate({ to: home, replace: true }), onError })}
        title={t("notes.note.deleteConfirm", { title: note.title })}
        confirmLabel={t("notes.common.delete")}
        destructive
      />
    </div>
  );
}
