/**
 * LOCATION PROMPT — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * First-visit card asking the shopper to share their current location.
 *  • Shown once (until answered) when no delivery location is saved
 *  • Waits for the festive welcome overlay to close so they never stack
 *  • "Allow" → browser permission → GPS → reverse geocode → saved location
 *  • "Enter manually" opens the regular location picker; "Not now" dismisses
 */

import * as React from "react";
import { Crosshair, Loader2, MapPin, PenLine, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  geolocationErrorMessage,
  getPrecisePosition,
  openLocationPicker,
  readDeliveryLocation,
  saveDeliveryLocation,
} from "@/lib/delivery-location";
import { getLocationTree, reverseGeocode } from "@/lib/delivery-fn";
import { matchLocation } from "@/lib/location-match";
import { Diya } from "@/components/home/FestiveArt";

const PROMPTED_KEY = "lm_location_prompted_v1";
const SHOW_DELAY_MS = 1200;

export function LocationPrompt() {
  const [open, setOpen] = React.useState(false);
  const [locating, setLocating] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    if (readDeliveryLocation() || localStorage.getItem(PROMPTED_KEY)) return;

    let timer: ReturnType<typeof setTimeout>;
    const show = () => {
      // Location may have been set in the meantime (e.g. another tab)
      if (!readDeliveryLocation()) setOpen(true);
    };
    const onWelcomeClosed = () => {
      timer = setTimeout(show, 500);
    };
    timer = setTimeout(() => {
      // Don't stack on top of the festive welcome card
      if (document.querySelector("[data-festive-welcome]")) {
        window.addEventListener("lm:welcome-closed", onWelcomeClosed, { once: true });
      } else {
        show();
      }
    }, SHOW_DELAY_MS);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("lm:welcome-closed", onWelcomeClosed);
    };
  }, []);

  const close = () => {
    localStorage.setItem(PROMPTED_KEY, "1");
    setOpen(false);
  };

  const allow = async () => {
    setError("");
    setLocating(true);
    try {
      const pos = await getPrecisePosition();
      const { latitude: lat, longitude: lng, accuracy } = pos.coords;
      const place = await reverseGeocode({ data: { lat, lng } });
      if (!place) {
        setError("We found your position but couldn't read the address. Please enter it manually.");
        return;
      }
      // Map the GPS address to a district so the right delivery zone applies
      const tree = await getLocationTree();
      const ids = matchLocation(tree, place.fullAddress, {
        district: place.district,
        province: place.province,
      });
      saveDeliveryLocation({
        city: place.city,
        fullAddress: place.fullAddress,
        lat,
        lng,
        accuracy: Math.round(accuracy),
        ...(ids ?? {}),
      });
      close();
      // Couldn't tell the district → let the shopper pick it
      if (!ids) openLocationPicker();
    } catch (err) {
      setError(geolocationErrorMessage(err));
    } finally {
      setLocating(false);
    }
  };

  const enterManually = () => {
    close();
    openLocationPicker();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 p-4 backdrop-blur-sm sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-prompt-title"
        className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-orange-100 bg-card shadow-2xl animate-in fade-in slide-in-from-bottom-4"
      >
        {/* festive header */}
        <div className="relative bg-gradient-to-br from-[#b30f1f] via-[#e31b23] to-[#f97316] px-5 pb-10 pt-6 text-center text-white">
          <button
            type="button"
            onClick={close}
            className="absolute right-3 top-3 grid size-8 place-items-center rounded-full text-white/80 hover:bg-white/15 hover:text-white"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
          <Diya className="absolute bottom-1 left-3 h-8 w-10" />
          <Diya className="absolute bottom-1 right-3 h-8 w-10" delay={0.5} />
          <p className="text-xs font-semibold uppercase tracking-widest text-[#ffd166]">Fast delivery all over Nepal</p>
        </div>

        {/* pin badge */}
        <div className="relative -mt-8 flex justify-center">
          <span className="relative grid size-16 place-items-center rounded-full border-4 border-card bg-primary text-primary-foreground shadow-lg">
            <span className="absolute inset-0 animate-ping rounded-full bg-primary/40" aria-hidden />
            <MapPin className="relative size-7" />
          </span>
        </div>

        <div className="px-5 pb-5 pt-3 text-center">
          <h2 id="location-prompt-title" className="text-lg font-extrabold text-foreground">
            Allow your current location?
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            We use it to show delivery time and charges for your area. You can change it anytime.
          </p>

          {error && (
            <p className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={allow}
            disabled={locating}
            className={cn(
              "mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground",
              "shadow-md transition-all hover:bg-primary-hover active:scale-[0.98] disabled:opacity-70",
            )}
          >
            {locating ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Finding your location…
              </>
            ) : (
              <>
                <Crosshair className="size-4" /> Use my current location
              </>
            )}
          </button>
          <button
            type="button"
            onClick={enterManually}
            disabled={locating}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-border py-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent disabled:opacity-60"
          >
            <PenLine className="size-4" /> Enter location manually
          </button>
          <button
            type="button"
            onClick={close}
            disabled={locating}
            className="mt-3 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
