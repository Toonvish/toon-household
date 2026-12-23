/**
 * What a note says, for the note's own screen and for the page behind a share link (ADR 0023): a text to read, or a list to
 * tick off with the open entries first. Where a change goes is the caller's {@link NoteEditor}.
 */
import { NOTE_LIMITS, parseNoteItems, type SharedNote } from "@toon/shared";
import { Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, ProgressBar, useToast } from "@/components/ui";
import { formatRelative } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { MutateCallbacks } from "@/lib/online-write";
import { openItems } from "@/modules/notes/lib/display";

/** A write of the list: `useOnlineMutation`'s answer, as far as the list needs it. */
interface NoteWrite<Vars> {
  isPending: boolean;
  mutate: (vars: Vars, callbacks?: MutateCallbacks<SharedNote>) => void;
}

export interface NoteEditor {
  canWrite: boolean;
  /** Why not, for the tooltip of a disabled control. */
  reason: string | undefined;
  setDone: (itemId: string, done: boolean) => void;
  uncheckAll: NoteWrite<void>;
  addItems: NoteWrite<string[]>;
}

export function NoteText({ note }: { note: Pick<SharedNote, "body" | "updatedAt"> }) {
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

export function NoteCheckList({
  note,
  editor,
  closed = false,
}: {
  note: Pick<SharedNote, "items">;
  editor: NoteEditor;
  /** Without the field for new entries: an archived list. */
  closed?: boolean;
}) {
  const t = useT();
  const toast = useToast();
  const { canWrite, setDone, uncheckAll } = editor;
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
                  disabled={!canWrite}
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
              loading={uncheckAll.isPending}
              disabled={!canWrite || uncheckAll.isPending}
              onClick={() => uncheckAll.mutate(undefined, { onError: (error) => toast.fromError(error) })}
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
                  disabled={!canWrite}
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

      {closed ? null : <AddItems editor={editor} />}
    </>
  );
}

/** One field at the bottom; it stays for the next entry. Several pasted lines become several entries. */
function AddItems({ editor: { addItems: add, canWrite, reason } }: { editor: NoteEditor }) {
  const t = useT();
  const toast = useToast();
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
            disabled={!canWrite}
            title={reason}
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
