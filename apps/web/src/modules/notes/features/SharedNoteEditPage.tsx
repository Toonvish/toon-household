/** The form behind a share link (`/shared/notes/$token/edit`, ADR 0023). */
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { SharedGone } from "@/components/share/SharedGone";
import { ErrorState, Skeleton } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useRouteParam } from "@/lib/nav";
import { useOnlineStatus } from "@/lib/pwa";
import { NoteEditForm } from "@/modules/notes/components/NoteEditForm";
import { linkEnded, useSharedNote, useUpdateSharedNote } from "@/modules/notes/lib/shared";

export function SharedNoteEditPage() {
  const t = useT();
  const token = useRouteParam("token") ?? "";
  const online = useOnlineStatus();
  const query = useSharedNote(token);
  const update = useUpdateSharedNote(token);
  const note = query.data;
  const target = { to: "/shared/notes/$token", params: { token } };

  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader
        title={t(note?.kind === "list" ? "notes.form.editList" : "notes.form.editText")}
        back={{ ...target, label: t("notes.common.back") }}
      />
      {/* A form that is open stays open: what was typed must not vanish because the link ended meanwhile. */}
      {note ? (
        <NoteEditForm
          loaded={note}
          update={update}
          reason={online ? undefined : t("common.session.offlineSaveBlocked")}
          target={target}
        />
      ) : linkEnded(query.error) ? (
        <SharedGone />
      ) : query.isPending ? (
        <Skeleton lines={5} />
      ) : (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      )}
    </div>
  );
}
