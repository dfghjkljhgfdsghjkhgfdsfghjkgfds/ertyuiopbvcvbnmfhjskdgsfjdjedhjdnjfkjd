import * as React from "react";
import { MapPin, Loader2, Navigation, X } from "lucide-react";
import { cn } from "@/lib/utils";
<<<<<<< HEAD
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
=======
import { onOpenLocationPicker, saveDeliveryLocation } from "@/lib/delivery-location";
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b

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
  const [error, setError] = React.useState("");
  const menuRef = React.useRef<HTMLDivElement>(null);

  // Other components (e.g. product page "Select delivery location") can open the picker.
  React.useEffect(() => onOpenLocationPicker(() => setOpen(true)), []);

<<<<<<< HEAD
  // Start the form from the saved location each time it opens.
=======
  // Other components (e.g. product page "Select delivery location") can open the picker.
  React.useEffect(() => onOpenLocationPicker(() => setOpen(true)), []);

  // Close on outside click
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  React.useEffect(() => {
    if (!open) return;
    setError("");
<<<<<<< HEAD
    setDraft(
      location
        ? {
            provinceId: location.provinceId,
            districtId: location.districtId,
            areaId: location.areaId,
            areaName: location.areaId ? "" : (location.area ?? ""),
          }
        : EMPTY_LOCATION,
=======

    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser");
      setIsDetecting(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;

          // Use reverse geocoding API (OpenStreetMap Nominatim - free)
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`,
          );

          if (!response.ok) throw new Error("Failed to get location details");

          const data = await response.json();
          const address = data.address;

          const locationData: LocationData = {
            pincode: address.postcode || "N/A",
            city: address.city || address.town || address.village || "Unknown",
            state: address.state || "Unknown",
          };

          setLocation(locationData);
          saveDeliveryLocation(locationData);
          setIsDetecting(false);
          setOpen(false);
        } catch (err) {
          setError("Failed to get location details. Please try manual entry.");
          setIsDetecting(false);
        }
      },
      (error) => {
        let message = "Unable to retrieve your location";
        if (error.code === error.PERMISSION_DENIED) {
          message = "Location permission denied. Please enable it in your browser settings.";
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          message = "Location information is unavailable.";
        } else if (error.code === error.TIMEOUT) {
          message = "Location request timed out.";
        }
        setError(message);
        setIsDetecting(false);
      },
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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
<<<<<<< HEAD
    const names = describeLocation(tree, v);
    saveDeliveryLocation({
      provinceId: v.provinceId,
      province: names.province,
      districtId: v.districtId,
      district: names.district,
      areaId: v.areaId,
      area: names.area,
    });
    setOpen(false);
  }

  function detectLocation() {
=======

    setIsDetecting(true);
    setError("");

    try {
      // Check if input is a pincode (6 digits)
      const isPincode = /^\d{6}$/.test(input);

      if (isPincode) {
        // For Indian pincodes, you can use India Post API or other services
        // For demo, we'll use a simple approach
        const locationData: LocationData = {
          pincode: input,
          city: "City", // In production, fetch from API
          state: "State", // In production, fetch from API
        };

        setLocation(locationData);
        saveDeliveryLocation(locationData);
        setManualInput("");
        setOpen(false);
      } else {
        // Search by city name using Nominatim
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(input)},Nepal&limit=1`,
        );

        if (!response.ok) throw new Error("Failed to search location");

        const data = await response.json();

        if (data.length === 0) {
          setError("Location not found. Please try a different search.");
          setIsDetecting(false);
          return;
        }

        const result = data[0];
        const locationData: LocationData = {
          pincode: "N/A",
          city: result.display_name.split(",")[0],
          state: result.display_name.split(",").slice(-2, -1)[0]?.trim() || "Nepal",
        };

        setLocation(locationData);
        saveDeliveryLocation(locationData);
        setManualInput("");
        setOpen(false);
      }
      setIsDetecting(false);
    } catch (err) {
      setError("Failed to find location. Please try again.");
      setIsDetecting(false);
    }
  }

  // Clear location
  function clearLocation() {
    setLocation(null);
    saveDeliveryLocation(null);
    setManualInput("");
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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
          const text = Object.values(addr).join(" | ").toLowerCase();
          // Match the longest district name present in the reverse-geocoded address.
          const district = [...tree.districts]
            .sort((a, b) => b.name.length - a.name.length)
            .find((d) => text.includes(d.name.split(" (")[0]!.toLowerCase()));
          if (!district) {
            setError("Couldn't match your position to a district. Please choose it below.");
            return;
          }
          const area = tree.areas
            .filter((a) => a.districtId === district.id)
            .find((a) => text.includes(a.name.split(" ")[0]!.toLowerCase()));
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
      { timeout: 10_000 },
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
