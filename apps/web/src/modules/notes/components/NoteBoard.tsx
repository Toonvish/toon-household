/** The three sections share one screen: notes as cards in columns, pinned ones first, with a search over all of them. */
import { noteMatches, sortNotes, type Note } from "@toon/shared";
import { Archive, ListChecks, NotebookPen, Plus, Search } from "lucide-react";
import { useState } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { EmptyState, ErrorState, Input, Skeleton, buttonClasses } from "@/components/ui";
import { iconButtonClasses } from "@/components/ui/IconButton";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { useNotes } from "@/modules/notes/lib/queries";
import { NoteCard } from "./NoteCard";

export type NoteSection = "all" | "lists" | "archive";

const inSection: Record<NoteSection, (note: Note) => boolean> = {
  all: (note) => !note.archived,
  lists: (note) => !note.archived && note.kind === "list",
  archive: (note) => note.archived,
};

export function NoteBoard({ section }: { section: NoteSection }) {
  const t = useT();
  const { query } = useNotes();
  const [search, setSearch] = useState("");
  const notes = sortNotes((query.data?.items ?? []).filter(inSection[section]));
  const shown = notes.filter((note) => noteMatches(note, search));
  const kind = section === "lists" ? "list" : "text";
  const newLabel = t(kind === "list" ? "notes.board.newList" : "notes.board.new");

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        actions={
          <AppLink
            to="/notes/new"
            search={{ kind }}
            className={iconButtonClasses()}
            aria-label={newLabel}
            title={newLabel}
          >
            <Plus aria-hidden="true" />
          </AppLink>
        }
      />
      {query.isPending ? (
        <Skeleton lines={6} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : notes.length === 0 ? (
        <Empty section={section} />
      ) : (
        <>
          <Input
            type="search"
            aria-label={t("notes.board.search")}
            placeholder={t("notes.board.search")}
            leftIcon={<Search />}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            autoComplete="off"
          />
          {shown.length === 0 ? (
            <p className="px-1 text-fg-muted">{t("notes.board.noMatch")}</p>
          ) : (
            <ul className="columns-2 gap-2.5 md:columns-3 xl:columns-4">
              {shown.map((note) => (
                <li key={note.id} className="mb-2.5 break-inside-avoid">
                  <NoteCard note={note} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function Empty({ section }: { section: NoteSection }) {
  const t = useT();
  if (section === "archive") {
    return (
      <EmptyState
        icon={<Archive />}
        title={t("notes.board.emptyArchive.title")}
        description={t("notes.board.emptyArchive.body")}
      />
    );
  }
  const lists = section === "lists";
  return (
    <EmptyState
      icon={lists ? <ListChecks /> : <NotebookPen />}
      title={t(lists ? "notes.board.emptyLists.title" : "notes.board.empty.title")}
      description={t(lists ? "notes.board.emptyLists.body" : "notes.board.empty.body")}
      action={
        <>
          {lists ? null : (
            <AppLink to="/notes/new" search={{ kind: "text" }} className={buttonClasses()}>
              {t("notes.board.new")}
            </AppLink>
          )}
          <AppLink
            to="/notes/new"
            search={{ kind: "list" }}
            className={buttonClasses({ variant: lists ? "primary" : "secondary" })}
          >
            {t("notes.board.newList")}
          </AppLink>
        </>
      }
    />
  );
}
