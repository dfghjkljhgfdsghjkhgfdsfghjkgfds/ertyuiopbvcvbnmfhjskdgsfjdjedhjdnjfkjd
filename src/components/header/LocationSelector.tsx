import * as React from "react";
import { MapPin, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { LOCATION_OPEN_EVENT, locationLabel, saveDeliveryLocation, useDeliveryLocation } from "@/lib/delivery-location";

export function LocationSelector({ className }: { className?: string }) {
  const location = useDeliveryLocation();
  const [open, setOpen] = React.useState(false);
  const [city, setCity] = React.useState("");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(LOCATION_OPEN_EVENT, show);
    return () => window.removeEventListener(LOCATION_OPEN_EVENT, show);
  }, []);
  React.useEffect(() => { if (open) { setCity(location?.city ?? ""); setError(""); } }, [open, location]);

  const save = () => {
    const value = city.trim();
    if (value.length < 2) { setError("Enter your city or delivery area."); return; }
    saveDeliveryLocation({ city: value });
    setOpen(false);
  };

  return <>
    <button type="button" onClick={() => setOpen(true)} className={cn("flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent", className)} aria-label="Choose delivery city">
      <MapPin className="size-4 shrink-0 text-primary" />
      <span className="hidden min-w-0 sm:block"><span className="block text-[10px] leading-none text-muted-foreground">Deliver to</span><span className="mt-1 block max-w-32 truncate text-xs font-bold text-foreground">{locationLabel(location) || "Enter city"}</span></span>
    </button>
    {open && <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-sm" onMouseDown={() => setOpen(false)}>
      <div role="dialog" aria-modal="true" aria-labelledby="location-title" className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3"><div><h2 id="location-title" className="text-lg font-bold">Delivery location</h2><p className="mt-1 text-sm text-muted-foreground">Enter your city or area. Province and district are not required.</p></div><button type="button" onClick={() => setOpen(false)} className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent"><X className="size-4" /></button></div>
        <label className="mt-5 block text-sm font-semibold">City / Area</label>
        <div className="relative mt-2"><MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input autoFocus value={city} onChange={(e) => { setCity(e.target.value); setError(""); }} onKeyDown={(e) => e.key === "Enter" && save()} placeholder="e.g. Kathmandu, Pokhara" className={cn("h-11 w-full rounded-xl border bg-background pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring", error ? "border-destructive" : "border-input")} /></div>
        {error && <p className="mt-1.5 text-xs font-medium text-destructive">{error}</p>}
        <button type="button" onClick={save} className="mt-5 w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground hover:bg-primary-hover">Save delivery location</button>
      </div>
    </div>}
  </>;
}