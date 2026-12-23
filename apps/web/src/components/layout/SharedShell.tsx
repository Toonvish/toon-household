import type { ReactNode } from "react";
import { OfflineBanner } from "./OfflineBanner";
import { useShellNav } from "./use-nav-items";
import { usePageTone } from "./use-page-tone";

/**
 * The frame of the pages behind share links (`/shared/<module>/…`, ADR 0023): the module's colour and the shell's column,
 * and no dock, rail or account, for the reader may have none.
 */
export function SharedShell({ children }: { children: ReactNode }) {
  const { tone } = useShellNav();
  usePageTone(tone);
  return (
    <div className="shell-column flex min-h-dvh flex-col bg-bg" data-dock="off">
      <div className="shell-banners">
        <OfflineBanner messageKey="common.share.offline" />
      </div>
      <main className="mx-auto flex w-full max-w-content flex-1 flex-col px-gutter pb-tabbar lg:[--gutter:1.75rem]">
        {children}
      </main>
    </div>
  );
}
