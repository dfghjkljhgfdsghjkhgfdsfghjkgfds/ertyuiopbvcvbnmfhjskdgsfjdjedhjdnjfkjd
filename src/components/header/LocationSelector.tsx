import * as React from "react";
import { Crosshair, Loader2, MapPin, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  LOCATION_OPEN_EVENT,
  geolocationErrorMessage,
  getPrecisePosition,
  locationLabel,
  saveDeliveryLocation,
  useDeliveryLocation,
  type DeliveryLocation,
} from "@/lib/delivery-location";
import { reverseGeocode } from "@/lib/delivery-fn";
import { LocationPrompt } from "@/components/header/LocationPrompt";

export function LocationSelector({ className }: { className?: string }) {
  const location = useDeliveryLocation();
  const [open, setOpen] = React.useState(false);
  const [city, setCity] = React.useState("");
  const [error, setError] = React.useState("");
  const [locating, setLocating] = React.useState(false);
  // Result of "Use my current location", kept until the user edits the text
  const [detected, setDetected] = React.useState<DeliveryLocation | null>(null);

  React.useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(LOCATION_OPEN_EVENT, show);
    return () => window.removeEventListener(LOCATION_OPEN_EVENT, show);
  }, []);
  React.useEffect(() => {
    if (open) {
      setCity(location?.city ?? "");
      setDetected(location?.lat !== undefined ? location : null);
      setError("");
    }
  }, [open, location]);

  const save = () => {
    const value = city.trim();
    if (value.length < 2) {
      setError("Enter your city or delivery area.");
      return;
    }
    saveDeliveryLocation(detected && detected.city === value ? detected : { city: value });
    setOpen(false);
  };

  const useCurrentLocation = async () => {
    setError("");
    setLocating(true);
    try {
      const pos = await getPrecisePosition();
      const { latitude: lat, longitude: lng, accuracy } = pos.coords;
      const place = await reverseGeocode({ data: { lat, lng } });
      if (!place) {
        setError("We found your position but couldn't read the address. Please type your area.");
        return;
      }
      const next: DeliveryLocation = {
        city: place.city,
        fullAddress: place.fullAddress,
        lat,
        lng,
        accuracy: Math.round(accuracy),
      };
      setDetected(next);
      setCity(next.city);
    } catch (err) {
      setError(geolocationErrorMessage(err));
    } finally {
      setLocating(false);
    }
  };

  return (
    <>
      <LocationPrompt />
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "flex items-center gap-1.5 sm:gap-2 rounded-lg px-1.5 sm:px-2.5 py-1.5 sm:py-2 text-left text-sm transition-colors hover:bg-accent min-w-0",
          className,
        )}
        aria-label="Choose delivery location"
        title={location?.fullAddress ?? location?.city}
      >
        <MapPin className="size-4 shrink-0 text-primary" />
        <span className="min-w-0 flex flex-col justify-center">
          <span className="hidden text-[10px] leading-none text-muted-foreground sm:block">Deliver to</span>
          <span className="max-w-[75px] xs:max-w-[110px] sm:max-w-32 truncate text-xs font-semibold sm:font-bold text-foreground">
            {locationLabel(location) || "Select location"}
          </span>
        </span>
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-sm"
          onMouseDown={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="location-title"
            className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="location-title" className="text-lg font-bold">
                  Delivery location
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Use your current location or type your city / area.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={useCurrentLocation}
              disabled={locating}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/5 py-3 text-sm font-bold text-primary transition-colors hover:bg-primary/10 disabled:opacity-70"
            >
              {locating ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Finding your exact location…
                </>
              ) : (
                <>
                  <Crosshair className="size-4" /> Use my current location
                </>
              )}
            </button>

            {detected && detected.city === city.trim() && (
              <div className="mt-3 rounded-xl border border-border bg-muted/40 p-3 text-xs">
                <p className="font-semibold text-foreground">{detected.fullAddress}</p>
                {detected.accuracy !== undefined && (
                  <p
                    className={cn(
                      "mt-1",
                      detected.accuracy <= 100 ? "text-success" : "text-muted-foreground",
                    )}
                  >
                    Accurate to about {detected.accuracy} m
                    {detected.accuracy > 100 && " — turn on GPS for a more precise location"}
                  </p>
                )}
              </div>
            )}

            <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" /> or enter manually
              <span className="h-px flex-1 bg-border" />
            </div>

            <label className="block text-sm font-semibold" htmlFor="delivery-city">
              City / Area
            </label>
            <div className="relative mt-2">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="delivery-city"
                autoFocus
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setError("");
                }}
                onKeyDown={(e) => e.key === "Enter" && save()}
                placeholder="e.g. Baneshwor, Kathmandu"
                className={cn(
                  "h-11 w-full rounded-xl border bg-background pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring",
                  error ? "border-destructive" : "border-input",
                )}
              />
            </div>
            {error && <p className="mt-1.5 text-xs font-medium text-destructive">{error}</p>}
            <button
              type="button"
              onClick={save}
              disabled={locating}
              className="mt-5 w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
            >
              Save delivery location
            </button>
          </div>
        </div>
      )}
    </>
  );
}
