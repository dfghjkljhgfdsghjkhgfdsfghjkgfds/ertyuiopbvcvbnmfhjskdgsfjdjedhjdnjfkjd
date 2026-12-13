import * as React from "react";
import { Link } from "@tanstack/react-router";
import { MapPin, Trash2 } from "lucide-react";

/**
 * ADDRESS BOOK — US delivery address remembered from the last checkout.
 * (Checkout saves it on this device; the next order fills it in automatically.)
 */

const DRAFT_KEY = "checkout-address-v1";

type Saved = {
  fullName?: string;
  businessName?: string;
  phone?: string;
  address?: string;
  apartment?: string;
  city?: string;
  state?: string;
  postalCode?: string;
};

export function AddressBook({
  defaultName,
  defaultPhone,
}: {
  defaultName?: string | null;
  defaultPhone?: string | null;
}) {
  const [saved, setSaved] = React.useState<Saved | null>(null);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      setSaved(raw ? (JSON.parse(raw) as Saved) : null);
    } catch {
      setSaved(null);
    }
  }, []);

  if (!saved?.address) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-6 text-center">
        <MapPin className="mx-auto size-8 text-muted-foreground" />
        <p className="mt-2 text-sm font-semibold text-foreground">No delivery address yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          The address you use at checkout is remembered here for your next order.
        </p>
        <Link to="/shop" className="mt-4 inline-flex rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          Start shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-primary">
          <MapPin className="size-5" />
        </span>
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-bold text-foreground">{saved.businessName || saved.fullName || defaultName}</p>
          {saved.businessName && saved.fullName && <p className="text-muted-foreground">Attn: {saved.fullName}</p>}
          <p className="mt-1 text-foreground">
            {saved.address}
            {saved.apartment ? `, ${saved.apartment}` : ""}
          </p>
          <p className="text-foreground">
            {saved.city}, {saved.state} {saved.postalCode}
          </p>
          <p className="mt-1 text-muted-foreground">{saved.phone || defaultPhone}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            localStorage.removeItem(DRAFT_KEY);
            setSaved(null);
          }}
          aria-label="Forget this address"
          className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">You can change it on the checkout page before placing an order.</p>
    </div>
  );
}
