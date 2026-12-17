/**
 * PromoPopup — one banner image shown once per browsing session on the homepage.
 * Controlled from Admin → Settings → Homepage popup (toggle, image, link, delay).
 * The whole image is the popup: an invisible close button sits over the "×" drawn
 * in the artwork and an invisible link covers its "Shop Now" button.
 */

import * as React from "react";
import { useLocation } from "@tanstack/react-router";
import { useStoreConfig } from "@/providers/StoreProvider";

const SEEN_KEY = "ads_promo_popup_seen";
// Pages where a popup would get in the way
const BLOCKED = [/^\/checkout/, /^\/auth/, /^\/login/, /^\/admin/, /^\/A1S2D3/];

export function PromoPopup() {
  const popup = useStoreConfig().display.promoPopup;
  const { pathname } = useLocation();
  const [open, setOpen] = React.useState(false);
  const [closing, setClosing] = React.useState(false);
  const [entered, setEntered] = React.useState(false);

  const src = popup?.imageUrl ? encodeURI(popup.imageUrl) : null;
  const link = popup?.linkUrl || "/shop?cat=fruits-vegetables";
  const eligible =
    !!popup?.enabled && !!src && pathname === "/" && !BLOCKED.some((r) => r.test(pathname));

  // Schedule once per session; preload the image so it never pops in half-loaded.
  React.useEffect(() => {
    if (!eligible || !src) return;
    try {
      if (sessionStorage.getItem(SEEN_KEY)) return;
    } catch {
      /* storage blocked — still show once per page load */
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const img = new Image();
    const ready = new Promise<boolean>((resolve) => {
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
    });
    img.src = src;
    const delay = Math.max(0, popup.delaySeconds ?? 2) * 1000;
    const started = Date.now();
    void ready.then((ok) => {
      if (cancelled || !ok) return;
      const show = () => {
        if (cancelled) return;
        // Don't stack on another dialog (e.g. the first-visit location prompt):
        // wait until it is closed, then show.
        if (document.querySelector('[role="dialog"], [role="alertdialog"]')) {
          timer = setTimeout(show, 500);
          return;
        }
        try {
          sessionStorage.setItem(SEEN_KEY, "1");
        } catch {
          /* ignore */
        }
        setOpen(true);
        requestAnimationFrame(() => requestAnimationFrame(() => setEntered(true)));
      };
      timer = setTimeout(show, Math.max(0, delay - (Date.now() - started)));
    });
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [eligible, src, popup?.delaySeconds]);

  const close = React.useCallback(() => {
    setEntered(false);
    setClosing(true);
    setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 220);
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close]);

  if (!open || !src) return null;
  const external = /^https?:\/\//.test(link);

  return (
    <div
      className={
        "fixed inset-0 z-[70] grid place-items-center bg-black/55 transition-opacity duration-200 " +
        (entered && !closing ? "opacity-100" : "opacity-0")
      }
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-label="Special offer"
    >
      <div
        className={
          "relative w-[92%] max-w-[850px] overflow-hidden rounded-2xl shadow-2xl transition-all duration-300 ease-out " +
          (entered && !closing ? "scale-100 opacity-100" : "scale-95 opacity-0")
        }
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={src}
          alt="Fruits & Vegetables in bulk — Shop now"
          className="block h-auto w-full select-none"
          draggable={false}
        />
        {/* Shop Now button area */}
        <a
          href={link}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          onClick={close}
          aria-label="Shop Now"
          className="absolute left-[3.5%] top-[74.75%] h-[13.5%] min-h-11 w-[27%] min-w-28 -translate-y-1/2 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        />
        {/* Close — sits over the × in the artwork */}
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute right-[1.8%] top-[3.2%] size-[5.6%] min-h-9 min-w-9 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        />
      </div>
    </div>
  );
}
