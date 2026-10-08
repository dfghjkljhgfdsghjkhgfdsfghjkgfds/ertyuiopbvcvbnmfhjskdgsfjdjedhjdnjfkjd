import * as React from "react";
import type { Destination } from "@/lib/fulfilment";

export type DeliveryLocation = { city: string };
const KEY = "lm_delivery_location_v3";
const LEGACY_KEY = "lm_delivery_location_v2";
const CHANGE_EVENT = "lm:location-change";
const OPEN_EVENT = "lm:open-location";

export function readDeliveryLocation(): DeliveryLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const current = JSON.parse(localStorage.getItem(KEY) ?? "null") as DeliveryLocation | null;
    if (current?.city?.trim()) return { city: current.city.trim() };
    const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? "null") as { area?: string; district?: string } | null;
    const city = legacy?.area || legacy?.district;
    return city ? { city } : null;
  } catch { return null; }
}

export function saveDeliveryLocation(location: DeliveryLocation | null): void {
  if (typeof window === "undefined") return;
  if (location?.city.trim()) localStorage.setItem(KEY, JSON.stringify({ city: location.city.trim() }));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function locationLabel(location: DeliveryLocation | null): string {
  return location?.city ?? "";
}

export function toDestination(location: DeliveryLocation | null): Destination | null {
  return location?.city.trim() ? { city: location.city.trim() } : null;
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