import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { ScreenHeader, type BackTarget } from "@/components/layout/ScreenHeader";
import { iconButtonClasses } from "@/components/ui/IconButton";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";

/**
 * The top of every calendar screen (ADR 0020): the shell's `ScreenHeader`. The manifest graph never imports this file:
 * screens are lazy, so the shell stays outside it.
 */
export interface CalendarPageHeaderProps {
  /** Default: the module's name, on the section screens. */
  title?: ReactNode;
  /** A quiet addition to the title: the year. */
  meta?: ReactNode;
  description?: ReactNode;
  back?: BackTarget;
  actions?: ReactNode;
  /** What the band says before the tabs (the week strip). */
  children?: ReactNode;
}

export function CalendarPageHeader(props: CalendarPageHeaderProps) {
  return <ScreenHeader {...props} />;
}

/** The round + of a section screen: opens `/calendar/new` with the day (and kind) preselected. */
export function NewEntryLink({
  date,
  kind,
}: {
  date?: string | undefined;
  kind?: "event" | "task" | "car" | undefined;
}) {
  const t = useT();
  return (
    <AppLink
      to="/calendar/new"
      search={{ date, kind }}
      className={iconButtonClasses()}
      aria-label={t("calendar.common.newEntry")}
      title={t("calendar.common.newEntry")}
    >
      <Plus aria-hidden="true" />
    </AppLink>
  );
}
