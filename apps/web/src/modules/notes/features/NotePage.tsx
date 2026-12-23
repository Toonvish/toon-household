/** One note (`/notes/$noteId`): a text to read, or a list to tick off with the open entries first. */
import { NOTE_LIMITS, parseNoteItems, type Note } from "@toon/shared";
import { Archive, ArchiveRestore, Check, Pencil, Pin, PinOff, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { ActionMenu, Badge, Button, ConfirmDialog, IconButton, ProgressBar, useToast } from "@/components/ui";
import { iconButtonClasses } from "@/components/ui/IconButton";
import { formatRelative } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { AppLink, useAppNavigate, useRouteParam } from "@/lib/nav";
import { useCanMutate } from "@/lib/session";
import { NotePlaceholder } from "@/modules/notes/components/NotePlaceholder";
import { openItems } from "@/modules/notes/lib/display";
import {
  useAddNoteItems,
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
  const { householdId, query } = useNotes();
  const { canMutate } = useCanMutate();
  const update = useUpdateNote(householdId, noteId);
  const remove = useDeleteNote(householdId);
  const [confirming, setConfirming] = useState(false);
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
      {note.archived ? <Badge className="self-start">{t("notes.note.archived")}</Badge> : null}
      {note.kind === "list" ? <CheckList note={note} householdId={householdId} /> : <Text note={note} />}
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

function Text({ note }: { note: Note }) {
  const t = useT();
  return (
    <>
      <section className="rounded-block bg-surface p-5">
        {note.body.trim() ? (
          <p className="whitespace-pre-wrap wrap-anywhere">{note.body}</p>
        ) : (
          <p className="text-fg-muted">{t("notes.note.emptyText")}</p>
        )}
      </section>
      <p className="px-1 text-sm text-fg-muted">
        {t("notes.note.changedAt", { when: formatRelative(note.updatedAt) })}
      </p>
    </>
  );
}

function CheckList({ note, householdId }: { note: Note; householdId: string }) {
  const t = useT();
  const toast = useToast();
  const { canMutate, reason } = useCanMutate();
  const setDone = useSetNoteItemDone(householdId, note.id);
  const uncheck = useUncheckNote(householdId, note.id);
  const total = note.items.length;
  const open = openItems(note);
  const done = note.items.filter((item) => item.done);

  return (
    <>
      {total > 0 ? (
        <div className="flex items-center gap-3 px-1">
          <ProgressBar value={total - open} max={total} tone="brand" label={t("notes.note.progressLabel")} />
          <span className="shrink-0 text-sm text-fg-muted tabular-nums">
            {t("notes.note.progress", { done: total - open, total })}
          </span>
        </div>
      ) : null}

      {open === 0 ? (
        <p className="px-1 text-fg-muted">{t(total === 0 ? "notes.note.emptyList" : "notes.note.allDone")}</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {note.items.map((item) =>
            item.done ? null : (
              <li key={item.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked="false"
                  aria-label={t("notes.note.check", { text: item.text })}
                  disabled={!canMutate}
                  onClick={() => setDone(item.id, true)}
                  className="flex min-h-15 w-full items-center gap-3 rounded-card bg-surface py-2 pr-3.5 pl-4.5 text-left transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-55"
                >
                  <span className="min-w-0 flex-1 font-semibold break-words hyphens-auto">{item.text}</span>
                  <span aria-hidden="true" className="size-8 shrink-0 rounded-full border-2 border-brand-text/70" />
                </button>
              </li>
            ),
          )}
        </ul>
      )}

      {done.length > 0 ? (
        <section className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-x-3 px-1">
            <h2 className="text-sm text-fg-muted">{t("notes.note.done")}</h2>
            <Button
              variant="ghost"
              size="sm"
              className="min-h-11 px-2! text-brand-text!"
              loading={uncheck.isPending}
              disabled={!canMutate || uncheck.isPending}
              onClick={() => uncheck.mutate(undefined, { onError: (error) => toast.fromError(error) })}
            >
              {t("notes.note.uncheckAll")}
            </Button>
          </div>
          <ul className="flex flex-wrap gap-1.5">
            {done.map((item) => (
              <li key={item.id} className="max-w-full">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked="true"
                  aria-label={t("notes.note.uncheck", { text: item.text })}
                  disabled={!canMutate}
                  onClick={() => setDone(item.id, false)}
                  className="flex min-h-11 max-w-full items-center gap-2 rounded-card bg-tone-soft px-4 py-2 text-left text-tone-soft-fg focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-55"
                >
                  <Check aria-hidden="true" className="size-4.5 shrink-0" />
                  <span className="min-w-0 break-words line-through">{item.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {note.archived ? null : (
        <AddItems householdId={householdId} noteId={note.id} disabledReason={canMutate ? undefined : (reason ?? "")} />
      )}
    </>
  );
}

/** One field at the bottom; it stays for the next entry. Several pasted lines become several entries. */
function AddItems({
  householdId,
  noteId,
  disabledReason,
}: {
  householdId: string;
  noteId: string;
  disabledReason: string | undefined;
}) {
  const t = useT();
  const toast = useToast();
  const add = useAddNoteItems(householdId, noteId);
  const [text, setText] = useState("");
  const items = parseNoteItems(text);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (items.length === 0 || add.isPending) return;
    add.mutate(items, { onSuccess: () => setText(""), onError: (error) => toast.fromError(error) });
  }

  return (
    <>
      <div className="flex-1" />
      <form onSubmit={submit} className="bar-fade sticky bottom-tabbar z-20">
        <div className="flex items-center gap-2 rounded-full bg-surface-2 p-1.5 pl-5 shadow-pop focus-within:outline-2 focus-within:outline-ring">
          <input
            aria-label={t("notes.note.addLabel")}
            placeholder={t("notes.note.addPlaceholder")}
            value={text}
            maxLength={NOTE_LIMITS.itemMax}
            disabled={disabledReason !== undefined}
            title={disabledReason}
            onChange={(event) => setText(event.target.value)}
            enterKeyHint="done"
            autoComplete="off"
            className="min-h-12 min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-fg-muted"
          />
          <Button type="submit" loading={add.isPending} disabled={items.length === 0 || add.isPending}>
            {t("notes.note.add")}
          </Button>
        </div>
      </form>
    </>
  );
}
