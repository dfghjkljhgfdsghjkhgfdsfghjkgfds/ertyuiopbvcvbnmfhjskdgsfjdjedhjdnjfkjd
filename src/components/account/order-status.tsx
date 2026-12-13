/**
 * ORDER STATUS UI — ADS Wholesaler
 * Labels, badges and tracking steps shared by the customer order pages.
 */

import { Check, ClipboardCheck, Home, Package, PackageCheck, Truck, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export const ORDER_BADGE: Record<string, string> = {
  pending: "Order Placed",
  payment_pending: "Awaiting Payment",
  confirmed: "Seller to Pack",
  processing: "Packed",
  shipped: "Shipped",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export const REQUEST_BADGE: Record<string, string> = {
  requested: "Requested",
  approved: "Approved",
  received: "Item Received",
  refunded: "Refunded",
  completed: "Completed",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export function StatusPill({
  status,
  kind = "order",
  exchange = false,
}: {
  status: string;
  kind?: "order" | "request";
  /** Return settled with a replacement instead of money */
  exchange?: boolean;
}) {
  const label =
    exchange && status === "refunded"
      ? "Exchanged"
      : ((kind === "order" ? ORDER_BADGE : REQUEST_BADGE)[status] ?? status);
  const tone =
    status === "cancelled" || status === "rejected"
      ? "bg-destructive/10 text-destructive"
      : status === "delivered" || status === "refunded" || status === "completed"
        ? "bg-success/10 text-success"
        : status === "withdrawn"
          ? "bg-muted text-muted-foreground"
          : "bg-muted text-foreground";
  return (
    <span className={cn("inline-flex rounded-full px-3 py-1 text-xs font-medium", tone)}>{label}</span>
  );
}

export const TRACK_STEPS = [
  { key: "pending", label: "Order Placed", icon: ClipboardCheck },
  { key: "confirmed", label: "Confirmed", icon: Check },
  { key: "processing", label: "Packed", icon: Package },
  { key: "shipped", label: "Shipped", icon: PackageCheck },
  { key: "out_for_delivery", label: "Out for Delivery", icon: Truck },
  { key: "delivered", label: "Delivered", icon: Home },
] as const;

export function stepIndex(status: string): number {
  if (status === "payment_pending") return 0;
  return TRACK_STEPS.findIndex((s) => s.key === status);
}

export { XCircle };

/**
 * Order timestamps come from "timestamp without time zone" columns holding UTC
 * ("2026-10-09 10:40:05.903"). Read those as UTC so they show in local time.
 */
export function parseDbDate(value: string): Date {
  const naive = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value);
  return new Date(naive ? `${value.replace(" ", "T")}Z` : value);
}

export function formatDateTime(iso: string): string {
  const d = parseDbDate(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : parseDbDate(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export const PAYMENT_LABEL: Record<string, string> = {
  cash_on_delivery: "Pay on Delivery",
  bank_transfer: "Bank Transfer",
  online_payment: "Online Payment",
};
