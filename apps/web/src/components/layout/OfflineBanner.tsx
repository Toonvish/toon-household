import { WifiOff } from "lucide-react";
import { useT, type MessageKey } from "@/lib/i18n";
import { useOnlineStatus } from "@/lib/pwa";

export interface OfflineBannerProps {
  /** What still works offline; default: the app's. */
  messageKey?: MessageKey;
}

/** Slim, always-visible hint while the device has no connection. */
export function OfflineBanner({ messageKey = "common.offlineBanner.message" }: OfflineBannerProps) {
  const online = useOnlineStatus();
  const t = useT();
  if (online) return null;
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-warning-soft px-3 py-2 text-center text-sm font-medium text-warning-soft-fg"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden="true" />
      {t(messageKey)}
    </div>
  );
}
