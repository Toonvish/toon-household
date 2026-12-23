/** A note behind a share link (`/shared/notes/$token`, ADR 0023): to read, to tick and to write, without an account. */
import { Pencil } from "lucide-react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { SharedGone } from "@/components/share/SharedGone";
import { ErrorState, Skeleton } from "@/components/ui";
import { iconButtonClasses } from "@/components/ui/IconButton";
import { useT } from "@/lib/i18n";
import { AppLink, useRouteParam } from "@/lib/nav";
import { useOnlineStatus } from "@/lib/pwa";
import { NoteCheckList, NoteText, type NoteEditor } from "@/modules/notes/components/NoteContent";
import {
  linkEnded,
  useAddSharedNoteItems,
  useSetSharedNoteItemDone,
  useSharedNote,
  useUncheckSharedNote,
} from "@/modules/notes/lib/shared";

export function SharedNotePage() {
  const t = useT();
  const token = useRouteParam("token") ?? "";
  const online = useOnlineStatus();
  const query = useSharedNote(token);
  const editor: NoteEditor = {
    canWrite: online,
    reason: online ? undefined : t("common.session.offlineSaveBlocked"),
    setDone: useSetSharedNoteItemDone(token),
    uncheckAll: useUncheckSharedNote(token),
    addItems: useAddSharedNoteItems(token),
  };
  const note = query.data;

  if (linkEnded(query.error)) {
    return (
      <div className="flex flex-col gap-4">
        <ScreenHeader />
        <SharedGone />
      </div>
    );
  }
  if (!note) {
    return (
      <div className="flex flex-col gap-4">
        <ScreenHeader />
        {query.isPending ? (
          <Skeleton lines={5} />
        ) : (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader
        title={note.title}
        description={t("notes.share.visitor")}
        actions={
          <AppLink
            to="/shared/notes/$token/edit"
            params={{ token }}
            className={iconButtonClasses()}
            aria-label={t("notes.common.edit")}
            title={t("notes.common.edit")}
          >
            <Pencil aria-hidden="true" />
          </AppLink>
        }
      />
      {note.kind === "list" ? <NoteCheckList note={note} editor={editor} /> : <NoteText note={note} />}
    </div>
  );
}
