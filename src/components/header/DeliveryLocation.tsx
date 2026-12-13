/**
 * DELIVERY LOCATION — "Welcome" popup + header button
 * ─────────────────────────────────────────────────────────────────────────────
 *  · Opens once per visit for shoppers with no saved location, and whenever
 *    any "Change location" button calls openLocationPicker().
 *  · "Detect my location" (GPS → address) or search a city / ZIP code.
 *  · Saved as "City, ST ZIP" — the format the delivery quote understands.
 */

import * as React from "react";
import { useRouterState } from "@tanstack/react-router";
import { ChevronDown, Loader2, LocateFixed, MapPin, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useStoreConfig } from "@/providers/StoreProvider";
import {
  LOCATION_OPEN_EVENT,
  geolocationErrorMessage,
  getPrecisePosition,
  locationLabel,
  openLocationPicker,
  readDeliveryLocation,
  saveDeliveryLocation,
  useDeliveryLocation,
} from "@/lib/delivery-location";
import { reverseGeocode, searchPlaces, type GeocodedLocation } from "@/lib/delivery-fn";

const PROMPTED_KEY = "lm_location_prompted";
/** Pages where a popup would get in the way */
const NO_PROMPT = /^\/(auth|checkout|admin|reset-password|verify)/;

function save(g: GeocodedLocation, coords?: { lat: number; lng: number; accuracy?: number }) {
  saveDeliveryLocation({ city: g.label, fullAddress: g.fullAddress, ...coords });
}

/** Popup — mount once (in the header). */
export function DeliveryLocationDialog() {
  const config = useStoreConfig();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = React.useState(false);

  // Any "Change location" button in the app
  React.useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(LOCATION_OPEN_EVENT, show);
    return () => window.removeEventListener(LOCATION_OPEN_EVENT, show);
  }, []);

  // First visit: ask once per browser session
  React.useEffect(() => {
    if (NO_PROMPT.test(pathname) || readDeliveryLocation()) return;
    if (sessionStorage.getItem(PROMPTED_KEY)) return;
    const t = setTimeout(() => {
      sessionStorage.setItem(PROMPTED_KEY, "1");
      setOpen(true);
    }, 1200);
    return () => clearTimeout(t);
  }, [pathname]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-[calc(100%-1.5rem)] gap-0 rounded-xl border-0 bg-white p-0 sm:max-w-[640px]">
        {open && <PickerBody storeName={config.name} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function PickerBody({ storeName, onDone }: { storeName: string; onDone: () => void }) {
  const [detecting, setDetecting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");
  const [results, setResults] = React.useState<GeocodedLocation[] | null>(null);
  const [searching, setSearching] = React.useState(false);

  // Debounced search
  React.useEffect(() => {
    const text = q.trim();
    if (text.length < 2) {
      setResults(null);
      return;
    }
    let live = true;
    setSearching(true);
    const t = setTimeout(async () => {
      const r = await searchPlaces({ data: { q: text } }).catch(() => []);
      if (!live) return;
      setResults(r);
      setSearching(false);
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const detect = async () => {
    setError(null);
    setDetecting(true);
    try {
      const pos = await getPrecisePosition({ targetAccuracy: 100, timeoutMs: 10000 });
      const { latitude: lat, longitude: lng, accuracy } = pos.coords;
      const g = await reverseGeocode({ data: { lat, lng } });
      if (!g) {
        setError("We couldn't find an address for your location. Please search for your city or ZIP code.");
        return;
      }
      save(g, { lat, lng, accuracy });
      onDone();
    } catch (err) {
      setError(geolocationErrorMessage(err));
    } finally {
      setDetecting(false);
    }
  };

  const pick = (g: GeocodedLocation) => {
    save(g);
    onDone();
  };

  return (
    <div className="p-6 sm:p-8">
      <DialogTitle className="text-lg font-medium text-foreground/80">
        Welcome to <span className="font-semibold text-primary">{storeName}</span>
      </DialogTitle>

      <div className="mt-5 flex items-start gap-4">
        <MapPin className="mt-0.5 size-9 shrink-0 text-[#153153]" strokeWidth={1.75} />
        <DialogDescription className="text-[15px] leading-relaxed text-foreground/80">
          Please provide your delivery location to see delivery times and charges for your area.
        </DialogDescription>
      </div>

      <div className="mt-6 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:pl-[52px]">
        <button
          type="button"
          onClick={detect}
          disabled={detecting}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-[var(--primary-hover)] disabled:opacity-70"
        >
          {detecting ? <Loader2 className="size-4 animate-spin" /> : <LocateFixed className="size-4" />}
          {detecting ? "Detecting…" : "Detect my location"}
        </button>

        <div className="flex items-center justify-center gap-1 text-muted-foreground" aria-hidden>
          <span className="h-px w-4 bg-border" />
          <span className="grid size-8 place-items-center rounded-full border border-border text-[10px] font-semibold">
            OR
          </span>
          <span className="h-px w-4 bg-border" />
        </div>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results?.[0]) pick(results[0]);
            }}
            placeholder="Search city or ZIP code"
            aria-label="Search delivery location"
            autoComplete="postal-code"
            className="h-11 w-full rounded-lg border border-border bg-white pl-9 pr-9 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          {searching && (
            <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}
        </div>
      </div>

      {error && <p className="mt-4 text-sm text-destructive sm:pl-[52px]">{error}</p>}

      {results && !searching && (
        <ul className="mt-4 max-h-60 overflow-y-auto rounded-lg border border-border sm:ml-[52px]">
          {results.length === 0 ? (
            <li className="px-4 py-3 text-sm text-muted-foreground">No places found. Try a city name or 5-digit ZIP.</li>
          ) : (
            results.map((r) => (
              <li key={r.label} className="border-b border-border last:border-0">
                <button
                  type="button"
                  onClick={() => pick(r)}
                  className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[#fff1e6]"
                >
                  <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-foreground">{r.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{r.fullAddress}</span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

/** Header button: "Delivery to · Austin, TX 78701 ▾" */
export function DeliveryLocationButton({ className, compact }: { className?: string; compact?: boolean }) {
  const label = locationLabel(useDeliveryLocation());
  if (compact) {
    return (
      <button
        type="button"
        onClick={openLocationPicker}
        className={cn("flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground", className)}
      >
        <MapPin className="size-3.5 shrink-0 text-primary" />
        <span className="shrink-0">Deliver to</span>
        <span className="truncate font-semibold text-foreground">{label || "Select location"}</span>
        <ChevronDown className="size-3.5 shrink-0" />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={openLocationPicker}
      className={cn(
        "flex max-w-[190px] flex-col items-start rounded-lg px-2 py-1 text-left transition-colors hover:bg-brand-soft",
        className,
      )}
    >
      <span className="text-[11px] font-medium text-muted-foreground">Delivery to</span>
      <span className="flex w-full items-center gap-1 text-sm font-semibold text-foreground">
        <span className="truncate">{label || "Select location"}</span>
        <ChevronDown className="size-4 shrink-0" />
      </span>
    </button>
  );
}
