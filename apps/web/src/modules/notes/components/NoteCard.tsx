import type { Note } from "@toon/shared";
import { Circle, CircleCheck, Link2, Pin } from "lucide-react";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { hasLongWord } from "@/lib/long-word";
import { AppLink } from "@/lib/nav";
import { listSummary } from "@/modules/notes/lib/display";

/** How many entries of a list a card shows. */
const PREVIEW_ITEMS = 5;

/** A note on the board: its title and the beginning of what it says. A pinned one is in the module's colour. */
export function NoteCard({ note }: { note: Note }) {
  const t = useT();
  const strong = note.pinned && !note.archived;
  return (
    <AppLink
      to="/notes/$noteId"
      params={{ noteId: note.id }}
      className={cn(
        "flex flex-col gap-1.5 rounded-block p-4",
        strong ? "bg-tone text-on-tone" : "bg-surface text-fg transition-colors duration-150 hover:bg-surface-2",
      )}
    >
      <span
        className={cn(
          "block font-display font-bold break-words hyphens-auto",
          hasLongWord(note.title, 11) ? "text-lg" : "text-display-md",
        )}
      >
        {/* Floated, so only the first line of the title is shorter: words are long and the columns narrow. */}
        {strong ? (
          <Pin role="img" aria-label={t("notes.board.pinned")} className="float-right mt-0.5 ml-1 size-4.5" />
        ) : null}
        {note.shared ? (
          <Link2 role="img" aria-label={t("notes.board.shared")} className="float-right mt-0.5 ml-1 size-4.5" />
        ) : null}
        {note.title}
      </span>
      {note.kind === "text" ? (
        note.body.trim() ? (
          <span className="line-clamp-6 text-sm whitespace-pre-line break-words hyphens-auto">{note.body.trim()}</span>
        ) : null
      ) : (
        <>
          {note.items.slice(0, PREVIEW_ITEMS).map((item) => (
            <span key={item.id} className="flex items-start gap-2 text-sm">
              {item.done ? (
                <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              ) : (
                <Circle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              )}
              <span
                className={cn("line-clamp-2 min-w-0 break-words hyphens-auto", item.done && "line-through opacity-75")}
              >
                {item.text}
              </span>
            </span>
          ))}
          <span className="text-sm font-semibold">{listSummary(note)}</span>
        </>
      )}
    </AppLink>
  );
}
