import type { ReactNode } from "react";
import { ScreenHeader, type BackTarget } from "@/components/layout/ScreenHeader";
import { PendingSyncNote } from "./PendingSyncNote";

/**
 * The top of every finance screen (ADR 0020): the shell's `ScreenHeader` and, right under its band, the note about
 * bookings that still wait for the network, so nothing ever sits above the band.
 *
 * The manifest graph (`index.ts`, `TodayBlock`, `StatusLine`, the settings section) must never import this file:
 * screens are lazy, so the shell stays outside it.
 */
export interface PageHeaderProps {
  /** Default: the module's name, on the four section screens. */
  title?: ReactNode;
  description?: ReactNode;
  back?: BackTarget;
  /** Icon buttons. AT MOST one `ActionMenu` beside them, never a row of text buttons (docs/spec.md §4.10). */
  actions?: ReactNode;
  /** What the band says before the tabs (the balance). */
  children?: ReactNode;
}

export function PageHeader(props: PageHeaderProps) {
  return (
    <>
      <ScreenHeader {...props} />
      <PendingSyncNote />
    </>
  );
}
