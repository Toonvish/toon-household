import { useLayoutEffect } from "react";
import type { Tone } from "./nav-items";

/** The page's tone goes on <html>, not on a wrapper: sheets and toasts are portals beside the app root. */
export function usePageTone(tone: Tone): void {
  useLayoutEffect(() => {
    document.documentElement.dataset.tone = tone;
    return () => {
      delete document.documentElement.dataset.tone;
    };
  }, [tone]);
}
