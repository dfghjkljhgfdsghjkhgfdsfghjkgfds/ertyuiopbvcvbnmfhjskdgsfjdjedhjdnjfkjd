/**
 * DELIVERY LOCATION — LightMart (client)
 * The shopper's chosen delivery location, shared between the header's
 * LocationSelector and the product page's "Delivery details" box.
 */

import * as React from "react";

export type DeliveryLocation = { pincode: string; city: string; state: string };

const KEY = "userLocation";
const CHANGE_EVENT = "lm:location-change";
const OPEN_EVENT = "lm:open-location";

export function readDeliveryLocation(): DeliveryLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as DeliveryLocation) : null;
  } catch {
    return null;
  }
}

export function saveDeliveryLocation(loc: DeliveryLocation | null): void {
  if (typeof window === "undefined") return;
  if (loc) localStorage.setItem(KEY, JSON.stringify(loc));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Ask the header's LocationSelector to open its picker. */
export function openLocationPicker(): void {
  if (typeof window === "undefined") return;
  window.scrollTo({ top: 0, behavior: "smooth" });
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onOpenLocationPicker(handler: () => void): () => void {
  window.addEventListener(OPEN_EVENT, handler);
  return () => window.removeEventListener(OPEN_EVENT, handler);
}

/** Current delivery location; re-renders when it changes in any component or tab. */
export function useDeliveryLocation(): DeliveryLocation | null {
  const [loc, setLoc] = React.useState<DeliveryLocation | null>(null);
  React.useEffect(() => {
    const sync = () => setLoc(readDeliveryLocation());
    sync();
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return loc;
}
