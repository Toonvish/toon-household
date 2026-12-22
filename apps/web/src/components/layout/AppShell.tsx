import { useCallback, useLayoutEffect, useState, type ReactNode } from "react";
import { CreateSheet } from "./CreateSheet";
import { Dock } from "./Dock";
import { OfflineBanner } from "./OfflineBanner";
import { SideRail } from "./SideRail";
import { UnverifiedEmailBanner } from "./UnverifiedEmailBanner";
import { UpdateBanner } from "./UpdateBanner";
import { useShellNav } from "./use-nav-items";

/**
 * Application frame (ADR 0020):
 *  - < lg:  one column under a floating dock; a screen below a section has no dock, so its own action bar has the room.
 *  - >= lg: the left rail and a centred content column.
 *
 * `<main>` owns the page's `mx-auto max-w-content px-gutter pb-tabbar`: a page root must not re-apply any of them (a
 * doubled `pb-tabbar` leaves a screenful of dead space under every screen). It has NO top padding: every screen starts
 * with `ScreenHeader`, whose band reaches the physical top edge. The wider desktop gutter is `--gutter`, NOT `lg:px-8`:
 * hand-written utilities are emitted after everything Tailwind generates, so `.px-gutter` would win.
 *
 * The page's tone goes on <html>, not on a wrapper: sheets and toasts are portals beside the app root.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { dock, tone, isTop, pathname } = useShellNav();
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const openCreate = useCallback(() => setCreatedAt(pathname), [pathname]);

  useLayoutEffect(() => {
    document.documentElement.dataset.tone = tone;
    return () => {
      delete document.documentElement.dataset.tone;
    };
  }, [tone]);

  return (
    <div className="min-h-dvh bg-bg" data-dock={isTop ? "on" : "off"}>
      <SideRail items={dock} onCreate={openCreate} />
      <div className="shell-column flex min-h-dvh flex-col lg:pl-rail">
        <div className="shell-banners">
          <OfflineBanner />
          <UnverifiedEmailBanner />
          <UpdateBanner />
        </div>
        <main className="mx-auto flex w-full max-w-content flex-1 flex-col px-gutter pb-tabbar lg:[--gutter:1.75rem]">
          {children}
        </main>
      </div>
      {isTop ? <Dock items={dock} onCreate={openCreate} /> : null}
      {/* Closed by any navigation, the back gesture included: it belongs to the screen it was opened on. */}
      <CreateSheet open={createdAt === pathname} onClose={() => setCreatedAt(null)} />
    </div>
  );
}
