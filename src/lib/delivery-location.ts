import * as React from "react";
import type { Destination } from "@/lib/fulfilment";

export type DeliveryLocation = {
  city: string;
  /** Province → District → Area chosen in the location picker (decides the zone) */
  provinceId?: string;
  districtId?: string;
  areaId?: string | null;
  /** Set when the location came from "Use my current location" */
  fullAddress?: string;
  lat?: number;
  lng?: number;
  /** GPS accuracy in metres */
  accuracy?: number;
};
const KEY = "lm_delivery_location_v3";
const LEGACY_KEY = "lm_delivery_location_v2";
const CHANGE_EVENT = "lm:location-change";
const OPEN_EVENT = "lm:open-location";

export function readDeliveryLocation(): DeliveryLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const current = JSON.parse(localStorage.getItem(KEY) ?? "null") as DeliveryLocation | null;
    if (current?.city?.trim()) return { ...current, city: current.city.trim() };
    const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? "null") as { area?: string; district?: string } | null;
    const city = legacy?.area || legacy?.district;
    return city ? { city } : null;
  } catch { return null; }
}

export function saveDeliveryLocation(location: DeliveryLocation | null): void {
  if (typeof window === "undefined") return;
  if (location?.city.trim()) localStorage.setItem(KEY, JSON.stringify({ ...location, city: location.city.trim() }));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function locationLabel(location: DeliveryLocation | null): string {
  return location?.city ?? "";
}

export function toDestination(location: DeliveryLocation | null): Destination | null {
  if (!location?.city.trim()) return null;
  return {
    city: location.city.trim(),
    provinceId: location.provinceId ?? null,
    districtId: location.districtId ?? null,
    areaId: location.areaId ?? null,
  };
}

export function openLocationPicker(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(OPEN_EVENT));
}

export function useDeliveryLocation(): DeliveryLocation | null {
  const [location, setLocation] = React.useState<DeliveryLocation | null>(null);
  React.useEffect(() => {
    const sync = () => setLocation(readDeliveryLocation());
    sync();
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(CHANGE_EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);
  return location;
}

export const LOCATION_OPEN_EVENT = OPEN_EVENT;

/**
 * Best GPS fix within `timeoutMs`. Watches the position with high accuracy and
 * resolves as soon as a reading is within `targetAccuracy` metres; otherwise
 * returns the most accurate reading seen when time runs out.
 */
export function getPrecisePosition(
  { targetAccuracy = 30, timeoutMs = 12000 }: { targetAccuracy?: number; timeoutMs?: number } = {},
): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Location is not supported on this device."));
      return;
    }
    // Browsers only allow location on secure pages (https or localhost). On a plain http
    // address (e.g. the dev server opened from a phone) they deny it without asking.
    if (typeof window !== "undefined" && !window.isSecureContext) {
      reject(new Error("Location detection needs a secure (https) connection. Search your city or ZIP code instead."));
      return;
    }
    let best: GeolocationPosition | null = null;
    let done = false;
    const finish = (pos: GeolocationPosition | null, err?: GeolocationPositionError) => {
      if (done) return;
      done = true;
      navigator.geolocation.clearWatch(watchId);
      clearTimeout(timer);
      if (pos) resolve(pos);
      else reject(err ?? new Error("Could not get your location."));
    };
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!best || pos.coords.accuracy < best.coords.accuracy) best = pos;
        if (pos.coords.accuracy <= targetAccuracy) finish(pos);
      },
      (err) => {
        // Keep waiting on transient errors if we already have a fix
        if (err.code === err.PERMISSION_DENIED || !best) finish(best, err);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: timeoutMs },
    );
    const timer = setTimeout(() => finish(best), timeoutMs);
  });
}

export function geolocationErrorMessage(err: unknown): string {
  const code = (err as GeolocationPositionError | undefined)?.code;
  if (code === 1) return "Location permission was denied. Allow location access in your browser settings and try again.";
  if (code === 2) return "Your location is unavailable. Turn on GPS / location services and try again.";
  if (code === 3) return "Getting your location took too long. Please try again.";
  return err instanceof Error ? err.message : "Could not get your location.";
}
