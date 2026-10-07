/**
 * DELIVERY LOCATION — LightMart (client)
<<<<<<< HEAD
 * The shopper's chosen delivery destination (province → district → area),
 * shared by the header picker, product page delivery box, cart and checkout.
 * Only ids are authoritative — the server re-validates them on every quote.
 */

import * as React from "react";
import type { Destination } from "@/lib/fulfilment";

export type DeliveryLocation = {
  provinceId: string;
  province: string;
  districtId: string;
  district: string;
  areaId: string | null;
  area: string | null;
};

const KEY = "lm_delivery_location_v2";
=======
 * The shopper's chosen delivery location, shared between the header's
 * LocationSelector and the product page's "Delivery details" box.
 */

import * as React from "react";

export type DeliveryLocation = { pincode: string; city: string; state: string };

const KEY = "userLocation";
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
const CHANGE_EVENT = "lm:location-change";
const OPEN_EVENT = "lm:open-location";

export function readDeliveryLocation(): DeliveryLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
<<<<<<< HEAD
    const v = raw ? (JSON.parse(raw) as Partial<DeliveryLocation>) : null;
    return v && v.districtId && v.provinceId ? (v as DeliveryLocation) : null;
=======
    return raw ? (JSON.parse(raw) as DeliveryLocation) : null;
>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
  } catch {
    return null;
  }
}

export function saveDeliveryLocation(loc: DeliveryLocation | null): void {
  if (typeof window === "undefined") return;
  if (loc) localStorage.setItem(KEY, JSON.stringify(loc));
  else localStorage.removeItem(KEY);
<<<<<<< HEAD
  // The old free-text location (city search) can't be priced — drop it.
  localStorage.removeItem("userLocation");
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** "Maitidevi, Kathmandu" / "Kathmandu" */
export function locationLabel(loc: DeliveryLocation): string {
  return [loc.area, loc.district].filter(Boolean).join(", ");
}

export function toDestination(loc: DeliveryLocation | null): Destination | null {
  return loc
    ? { provinceId: loc.provinceId, districtId: loc.districtId, areaId: loc.areaId }
    : null;
}

=======
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

>>>>>>> b81311d69b21d3dee2a5964c3fef10f7ec27014b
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
