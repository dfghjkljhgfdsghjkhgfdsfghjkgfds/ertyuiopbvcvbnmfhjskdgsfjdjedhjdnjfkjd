/**
 * COLOUR MODE — light / dark / system (storefront only)
 * The shopper's choice is kept in localStorage and applied as the "dark" class
 * on <html>. COLOR_MODE_SCRIPT runs in <head> before the page paints, so there
 * is no white flash. The admin panel always stays light.
 */

import * as React from "react";

export type ColorMode = "light" | "dark" | "system";

const KEY = "lm_color_mode";
const CHANGE_EVENT = "lm:color-mode";

export function getColorMode(): ColorMode {
  if (typeof window === "undefined") return "light";
  const v = localStorage.getItem(KEY);
  return v === "dark" || v === "system" ? v : "light";
}

function prefersDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/** Add / remove the "dark" class. `enabled: false` (admin pages) forces light. */
export function applyColorMode(mode: ColorMode = getColorMode(), enabled = true): void {
  if (typeof document === "undefined") return;
  const dark = enabled && (mode === "dark" || (mode === "system" && prefersDark()));
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

export function setColorMode(mode: ColorMode): void {
  localStorage.setItem(KEY, mode);
  applyColorMode(mode);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Current choice; re-renders when it changes (also from other tabs). */
export function useColorMode(): [ColorMode, (m: ColorMode) => void] {
  const [mode, setMode] = React.useState<ColorMode>("light");
  React.useEffect(() => {
    const sync = () => setMode(getColorMode());
    sync();
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return [mode, setColorMode];
}

/**
 * Keeps <html class="dark"> right while browsing: off on admin pages, and
 * following the phone / computer setting when the choice is "system".
 */
export function useApplyColorMode(isAdmin: boolean): void {
  React.useEffect(() => {
    applyColorMode(getColorMode(), !isAdmin);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => applyColorMode(getColorMode(), !isAdmin);
    mq.addEventListener("change", update);
    window.addEventListener(CHANGE_EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      mq.removeEventListener("change", update);
      window.removeEventListener(CHANGE_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, [isAdmin]);
}

/** Inline <head> script: apply the saved mode before first paint (storefront only). */
export const COLOR_MODE_SCRIPT = `(function(){try{var m=localStorage.getItem("${KEY}");var p=location.pathname;if(p==="/A1S2D3"||p.indexOf("/A1S2D3/")===0)return;var d=m==="dark"||(m==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);if(d){document.documentElement.classList.add("dark");document.documentElement.style.colorScheme="dark";}}catch(e){}})();`;
