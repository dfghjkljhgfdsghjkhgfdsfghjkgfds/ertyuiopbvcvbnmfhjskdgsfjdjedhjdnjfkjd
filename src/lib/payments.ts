/**
 * PAYMENT ABSTRACTION — LightMart
 * ─────────────────────────────────────────────────────────────────────────────
 * Defines the payment provider interface and all available payment methods.
 *
 * DESIGN PRINCIPLES
 * ─────────────────────────────────────────────────────────────────────────────
 * • No payment method is faked as successful unless real money changes hands.
 * • Cash on Delivery is genuinely fulfilled — no payment gateway required.
 * • Online payment methods are registered but show as "pending integration"
 *   until a real provider (Stripe, Khalti, eSewa, PayPal, etc.) is wired.
 * • The checkout UI shows only methods where `available === true`.
 *
 * ADDING A REAL PAYMENT PROVIDER
 * ─────────────────────────────────────────────────────────────────────────────
 *   1. Set `available: true` on the relevant method below.
 *   2. Implement the `initiate` function for that method.
 *   3. Add a webhook handler route to receive payment confirmations.
 *   4. Update the order status from "payment_pending" → "confirmed" on success.
 *
 * No component files change when adding a new provider.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type PaymentMethodId = "cash_on_delivery" | "bank_transfer" | "online_payment";

export type PaymentMethod = {
  id: PaymentMethodId;
  label: string;
  description: string;
  /** true = customers can select this method on the checkout page */
  available: boolean;
  /** true = order is paid at delivery; no gateway integration needed */
  isOffline: boolean;
  /**
   * Icon name from the lucide-react registry — rendered by PaymentSelector.
   * Keep as a string to stay framework-agnostic in this data file.
   */
  icon: "banknote" | "credit-card" | "smartphone" | "wallet";
  /**
   * For online methods: URL to redirect to for payment initiation.
   * null = provider not yet configured.
   */
  providerUrl: string | null;
};

// ─── Payment method registry ──────────────────────────────────────────────────
//
// Built from the store config so the admin "Payments" settings page controls
// what customers see. Offline methods (COD, bank transfer) can be switched on
// freely; "online_payment" stays unavailable until a gateway is integrated.

import { storeConfig, type StoreConfig } from "@/config/store";

export function getPaymentMethods(
  config: Pick<StoreConfig, "payments"> = storeConfig,
): PaymentMethod[] {
  const { cod, bankTransfer } = config.payments;
  return [
    {
      id: "cash_on_delivery",
      label: cod.label,
      description: cod.description,
      available: cod.enabled,
      isOffline: true,
      icon: "banknote",
      providerUrl: null,
    },
    {
      id: "bank_transfer",
      label: bankTransfer.label,
      description: bankTransfer.description,
      available: bankTransfer.enabled,
      isOffline: true,
      icon: "wallet",
      providerUrl: null,
    },
    {
      id: "online_payment",
      label: "Online Payment",
      description: "Pay securely via card, mobile banking, or digital wallet. (Coming soon)",
      available: false, // Set true + implement initiate() when a provider is configured
      isOffline: false,
      icon: "credit-card",
      providerUrl: null,
    },
  ];
}

/** Static default list — prefer getPaymentMethods(config) so admin settings apply. */
export const paymentMethods: PaymentMethod[] = getPaymentMethods();

/** Returns only the payment methods available for the given store configuration. */
export function getAvailablePaymentMethods(
  config?: Pick<StoreConfig, "payments">,
): PaymentMethod[] {
  return getPaymentMethods(config).filter((m) => m.available);
}

/** Look up a payment method by id. */
export function getPaymentMethod(
  id: PaymentMethodId,
  config?: Pick<StoreConfig, "payments">,
): PaymentMethod | undefined {
  return getPaymentMethods(config).find((m) => m.id === id);
}
