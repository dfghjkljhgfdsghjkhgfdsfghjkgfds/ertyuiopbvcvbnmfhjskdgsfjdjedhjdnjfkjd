import * as React from "react";
import { MapPin, Loader2, Navigation, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * LOCATION SELECTOR — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Location/Pincode selector with:
 * - Auto-detect location using browser geolocation
 * - Manual pincode/location entry
 * - Shows "Deliver to [Location]"
 * - Dropdown with location options
 */

type LocationSelectorProps = {
  className?: string;
};

type LocationData = {
  pincode: string;
  city: string;
  state: string;
};

export function LocationSelector({ className }: LocationSelectorProps) {
  const [open, setOpen] = React.useState(false);
<<<<<<< HEAD
  const [location, setLocation] = React.useState<LocationData | null>(null);
=======
  const [location, setLocation] = React.useState<LocationData | null>(() => {
    // Load from localStorage on mount — guard for SSR (localStorage doesn't exist in Node)
    if (typeof window === "undefined") return null;
    const saved = localStorage.getItem("userLocation");
    return saved ? JSON.parse(saved) : null;
  });
>>>>>>> 2cb0b58749d45a8d2d9c2674fe73612918a124e3
  const [isDetecting, setIsDetecting] = React.useState(false);
  const [manualInput, setManualInput] = React.useState("");
  const [error, setError] = React.useState("");
  const menuRef = React.useRef<HTMLDivElement>(null);
  const [isClient, setIsClient] = React.useState(false);

  // Load from localStorage only on client side
  React.useEffect(() => {
    setIsClient(true);
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("userLocation");
      if (saved) {
        try {
          setLocation(JSON.parse(saved));
        } catch (e) {
          console.error("Failed to parse saved location:", e);
        }
      }
    }
  }, []);

  // Close on outside click
  React.useEffect(() => {
    if (!open) return;
    function onOutside(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  // Close on Escape
  React.useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Auto-detect location using browser geolocation
  async function detectLocation() {
    setIsDetecting(true);
    setError("");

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
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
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
<<<<<<< HEAD
          if (typeof window !== "undefined") {
            localStorage.setItem("userLocation", JSON.stringify(locationData));
          }
=======
          if (typeof window !== "undefined") localStorage.setItem("userLocation", JSON.stringify(locationData));
>>>>>>> 2cb0b58749d45a8d2d9c2674fe73612918a124e3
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
      }
    );
  }

  // Validate and set manual pincode
  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    
    const input = manualInput.trim();
    if (!input) {
      setError("Please enter a pincode or city name");
      return;
    }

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
<<<<<<< HEAD
        if (typeof window !== "undefined") {
          localStorage.setItem("userLocation", JSON.stringify(locationData));
        }
=======
        if (typeof window !== "undefined") localStorage.setItem("userLocation", JSON.stringify(locationData));
>>>>>>> 2cb0b58749d45a8d2d9c2674fe73612918a124e3
        setManualInput("");
        setOpen(false);
      } else {
        // Search by city name using Nominatim
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(input)},India&limit=1`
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
          state: "India",
        };

        setLocation(locationData);
        if (typeof window !== "undefined") {
          localStorage.setItem("userLocation", JSON.stringify(locationData));
        }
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
<<<<<<< HEAD
    if (typeof window !== "undefined") {
      localStorage.removeItem("userLocation");
    }
=======
    if (typeof window !== "undefined") localStorage.removeItem("userLocation");
>>>>>>> 2cb0b58749d45a8d2d9c2674fe73612918a124e3
    setManualInput("");
    setError("");
  }

  return (
    <div ref={menuRef} className={cn("relative", className)}>
      {/* Trigger Button */}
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
          <span className="text-[10px] font-normal text-muted-foreground">
            Deliver to
          </span>
          <span className="text-xs font-semibold text-foreground truncate max-w-[100px]">
            {location ? (location.pincode !== "N/A" ? location.pincode : location.city) : "Select"}
          </span>
        </div>
      </button>

      {/* Dropdown */}
      {open && (
        <div
          className={cn(
            "absolute left-0 md:left-auto md:right-0 top-full z-50 mt-2",
            "w-[calc(100vw-2rem)] md:w-80 rounded-xl border border-border bg-card",
            "shadow-[var(--shadow-lg)] overflow-hidden",
            "animate-in fade-in-0 zoom-in-95 duration-150",
          )}
        >
          {/* Header */}
          <div className="border-b border-border px-4 py-3">
            <h3 className="text-sm font-bold text-foreground">Choose your location</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Select a delivery location to see product availability
            </p>
          </div>

          {/* Content */}
          <div className="p-4 space-y-3">
            {/* Current Location */}
            {location && (
              <div className="rounded-lg bg-accent/50 p-3 flex items-start justify-between">
                <div className="flex items-start gap-2">
                  <MapPin className="size-4 shrink-0 mt-0.5 text-primary" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {location.city}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {location.pincode !== "N/A" ? `Pincode: ${location.pincode}` : location.state}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearLocation}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="size-4" />
                </button>
              </div>
            )}

            {/* Auto-detect Button */}
            <button
              type="button"
              onClick={detectLocation}
              disabled={isDetecting}
              className={cn(
                "flex w-full items-center justify-center gap-2 rounded-lg",
                "bg-primary text-primary-foreground py-2.5 text-sm font-semibold",
                "hover:bg-primary-hover active:opacity-90 transition-all",
                "disabled:opacity-60 disabled:pointer-events-none",
              )}
            >
              {isDetecting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Detecting...
                </>
              ) : (
                <>
                  <Navigation className="size-4" />
                  Use my current location
                </>
              )}
            </button>

            {/* Divider */}
            <div className="flex items-center gap-2">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground">OR</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            {/* Manual Entry Form */}
            <form onSubmit={handleManualSubmit} className="space-y-2">
              <div>
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Enter pincode or city name"
                  className={cn(
                    "w-full rounded-lg border border-border bg-background px-3 py-2",
                    "text-sm text-foreground placeholder:text-muted-foreground",
                    "focus:outline-none focus:ring-2 focus:ring-ring",
                  )}
                />
              </div>
              <button
                type="submit"
                disabled={isDetecting || !manualInput.trim()}
                className={cn(
                  "w-full rounded-lg border border-primary py-2",
                  "text-sm font-semibold text-primary",
                  "hover:bg-primary/5 active:bg-primary/10 transition-colors",
                  "disabled:opacity-50 disabled:pointer-events-none",
                )}
              >
                Apply
              </button>
            </form>

            {/* Error Message */}
            {error && (
              <div className="rounded-lg bg-destructive/10 p-3">
                <p className="text-xs text-destructive">{error}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
