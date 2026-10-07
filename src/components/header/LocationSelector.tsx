import * as React from "react";
import { MapPin, Loader2, Navigation, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  locationLabel,
  onOpenLocationPicker,
  saveDeliveryLocation,
  useDeliveryLocation,
} from "@/lib/delivery-location";
import {
  EMPTY_LOCATION,
  LocationFields,
  describeLocation,
  useLocationTree,
  type LocationValue,
} from "@/components/location/LocationFields";

/**
 * LOCATION SELECTOR — LightMart header
 * ─────────────────────────────────────────────────────────────────────────────
 * "Deliver to …" picker. The shopper chooses Province → District (→ area);
 * delivery estimates and charges across the site are quoted for this choice.
 * "Use my current location" matches the browser's position to a district.
 */

export function LocationSelector({ className }: { className?: string }) {
  const [open, setOpen] = React.useState(false);
  const location = useDeliveryLocation();
  const { data: tree } = useLocationTree();
  const [draft, setDraft] = React.useState<LocationValue>(EMPTY_LOCATION);
  const [isDetecting, setIsDetecting] = React.useState(false);
  const [detectedCoords, setDetectedCoords] = React.useState<{
    latitude: number;
    longitude: number;
    accuracyMeters: number;
  } | null>(null);
  const [error, setError] = React.useState("");
  const menuRef = React.useRef<HTMLDivElement>(null);

  // Other components (e.g. product page "Select delivery location") can open the picker.
  React.useEffect(() => onOpenLocationPicker(() => setOpen(true)), []);

  // Start the form from the saved location each time it opens.
  React.useEffect(() => {
    if (!open) return;
    setError("");
    setDetectedCoords(null);
    setDraft(
      location
        ? {
            provinceId: location.provinceId,
            districtId: location.districtId,
            areaId: location.areaId,
            areaName: location.areaId ? "" : (location.area ?? ""),
          }
        : EMPTY_LOCATION,
    );
  }, [open, location]);

  React.useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function apply(v: LocationValue) {
    if (!v.provinceId || !v.districtId) {
      setError("Please choose your province and district.");
      return;
    }
    const names = describeLocation(tree, v);
    saveDeliveryLocation({
      provinceId: v.provinceId,
      province: names.province,
      districtId: v.districtId,
      district: names.district,
      areaId: v.areaId,
      area: names.area,
      ...(detectedCoords ?? {}),
    });
    setOpen(false);
  }

  function detectLocation() {
    setError("");
    if (!navigator.geolocation || !tree) {
      setError("Location detection isn't available in this browser.");
      return;
    }
    setIsDetecting(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.latitude}&lon=${coords.longitude}`,
          );
          if (!res.ok) throw new Error("lookup failed");
          const addr = ((await res.json()) as { address?: Record<string, string> }).address ?? {};
          const normalize = (value: string) =>
            value
              .toLowerCase()
              .normalize("NFD")
              .replace(/[̀-ͯ]/g, "")
              .replace(/[^a-z0-9]+/g, " ")
              .trim();
          const text = normalize(Object.values(addr).join(" | "));
          const areaNames = [
            addr.suburb,
            addr.neighbourhood,
            addr.city_district,
            addr.municipality,
            addr.city,
            addr.town,
            addr.village,
          ]
            .filter((value): value is string => Boolean(value))
            .map(normalize);
          const matchedArea = [...tree.areas]
            .sort((a, b) => b.name.length - a.name.length)
            .find((a) => {
              const name = normalize(
                a.name.replace(/(municipality|metropolitan|sub metropolitan|rural)/gi, ""),
              );
              return areaNames.some(
                (candidate) => candidate.includes(name) || name.includes(candidate),
              );
            });
          const district =
            (matchedArea
              ? tree.districts.find((d) => d.id === matchedArea.districtId)
              : undefined) ??
            [...tree.districts]
              .sort((a, b) => b.name.length - a.name.length)
              .find((d) => {
                const name = normalize(d.name.split(" (")[0]!);
                return text.includes(name) || areaNames.some((value) => value.includes(name));
              });
          setDetectedCoords({
            latitude: coords.latitude,
            longitude: coords.longitude,
            accuracyMeters: Math.round(coords.accuracy),
          });
          if (!district) {
            setError("GPS found, but district could not be identified. Please select it below.");
            return;
          }
          const area =
            matchedArea?.districtId === district.id
              ? matchedArea
              : tree.areas.find((candidate) => {
                  if (candidate.districtId !== district.id) return false;
                  const name = normalize(
                    candidate.name.replace(
                      /(municipality|metropolitan|sub metropolitan|rural)/gi,
                      "",
                    ),
                  );
                  return areaNames.some((value) => value.includes(name) || name.includes(value));
                });
          setError("");
          setDraft({
            provinceId: district.provinceId,
            districtId: district.id,
            areaId: area?.id ?? null,
            areaName: "",
          });
        } catch {
          setError("Failed to detect your location. Please choose it below.");
        } finally {
          setIsDetecting(false);
        }
      },
      (err) => {
        setIsDetecting(false);
        setError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Please choose your location below."
            : "Unable to retrieve your location.",
        );
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 },
    );
  }

  return (
    <div ref={menuRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex items-center gap-1.5 rounded-lg px-2 md:px-2.5 py-1.5 md:py-2",
          "text-xs md:text-sm transition-all duration-150",
          open
            ? "bg-accent text-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-foreground",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
      >
        <MapPin className="size-4 shrink-0" />
        <div className="hidden md:flex flex-col items-start leading-tight">
          <span className="text-[10px] font-normal text-muted-foreground">Deliver to</span>
          <span className="max-w-[110px] truncate text-xs font-semibold text-foreground">
            {location ? (location.area ?? location.district) : "Select"}
          </span>
        </div>
      </button>

      {open && (
        <div
          className={cn(
            "absolute left-0 top-full z-50 mt-2",
            "w-[calc(100vw-2rem)] md:w-96 rounded-xl border border-border bg-card",
            "shadow-[var(--shadow-lg)] overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150",
          )}
        >
          <div className="flex items-start justify-between border-b border-border px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-foreground">Choose your delivery location</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Delivery time and charges depend on where you are.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setOpen(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="space-y-3 p-4">
            {location && (
              <p className="rounded-lg bg-accent/50 px-3 py-2 text-xs text-muted-foreground">
                Current:{" "}
                <span className="font-semibold text-foreground">{locationLabel(location)}</span>,{" "}
                {location.province}
              </p>
            )}
            <button
              type="button"
              onClick={detectLocation}
              disabled={isDetecting || !tree}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary py-2 text-sm font-semibold text-primary hover:bg-primary/5 disabled:opacity-60"
            >
              {isDetecting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Navigation className="size-4" />
              )}
              {isDetecting ? "Detecting…" : "Use my current location"}
            </button>

            <LocationFields
              value={draft}
              onChange={setDraft}
              areaOptional
              className="sm:grid-cols-2"
            />

            {detectedCoords && (
              <p className="rounded-lg bg-success/10 px-3 py-2 text-xs text-success">
                Precise location detected (about {detectedCoords.accuracyMeters} m accuracy).
              </p>
            )}

            {error && (
              <p className="rounded-lg bg-destructive/10 p-2.5 text-xs text-destructive">{error}</p>
            )}

            <div className="flex gap-2">
              {location && (
                <button
                  type="button"
                  onClick={() => {
                    saveDeliveryLocation(null);
                    setOpen(false);
                  }}
                  className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-accent"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => apply(draft)}
                className="flex-1 rounded-lg bg-primary py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                Save location
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
