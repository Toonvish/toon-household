/**
 * Colour scheme handling. Default is "system" (prefers-color-scheme); an explicit
 * choice is stored in localStorage and applied as `data-theme` on <html>, which the
 * CSS variables in styles/theme.css react to.
 */
import { useCallback, useEffect, useState } from "react";
import { readStorage, storageKeys, writeStorage } from "./storage";
import { THEME_COLORS } from "./theme-colors";

export type ThemePreference = "system" | "light" | "dark";

export function readThemePreference(): ThemePreference {
  const stored = readStorage(storageKeys.theme);
  return stored === "light" || stored === "dark" ? stored : "system";
}

/** Applies the preference to the document. Safe to call before React mounts. */
export function applyTheme(preference: ThemePreference): void {
  const root = document.documentElement;
  if (preference === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", preference);

  // Keep the browser UI colour in sync with the rendered background.
  const dark =
    preference === "dark" || (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = dark ? THEME_COLORS.dark : THEME_COLORS.light;
}

/** `rgb(r, g, b)` or `color(srgb r g b)` (what a `color-mix()` computes to) as a hex every browser takes in a meta tag. */
export function hexFromComputed(value: string): string | null {
  const srgb = value.startsWith("color(srgb");
  if (!srgb && !value.startsWith("rgb")) return null;
  const numbers = value.slice(value.indexOf(srgb ? "srgb" : "(") + (srgb ? 4 : 1)).match(/[\d.]+(?:e-?\d+)?/g);
  if (!numbers || numbers.length < 3) return null;
  const channel = (raw: string) =>
    Math.min(255, Math.round(Number(raw) * (srgb ? 255 : 1)))
      .toString(16)
      .padStart(2, "0");
  return `#${numbers.slice(0, 3).map(channel).join("")}`;
}

/**
 * Paints the browser's own bar (status bar of an installed app) in the background colour of `element`, a module's
 * header band. Returns the undo, which puts the plain page colour back.
 */
export function paintBrowserBar(element: HTMLElement | null): (() => void) | undefined {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!element || !meta) return undefined;
  const color = hexFromComputed(getComputedStyle(element).backgroundColor);
  if (color) meta.content = color;
  return () => applyTheme(readThemePreference());
}

export function useTheme(): {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  resolved: "light" | "dark";
} {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => readThemePreference());
  const [systemDark, setSystemDark] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
  }, []);

  useEffect(() => {
    applyTheme(preference);
  }, [preference, systemDark]);

  const setPreference = useCallback((next: ThemePreference) => {
    writeStorage(storageKeys.theme, next === "system" ? null : next);
    setPreferenceState(next);
  }, []);

  return {
    preference,
    setPreference,
    resolved: preference === "system" ? (systemDark ? "dark" : "light") : preference,
  };
}
