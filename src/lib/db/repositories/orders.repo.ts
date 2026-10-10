// SHIM — canonical location moved to backend/repositories/orders/orders.repo.ts
// Fallback implementation for when USE_DB=false

export class OutOfStockError extends Error {
  constructor(public productId: string, message: string) {
    super(message);
    this.name = "OutOfStockError";
  }
}

export type OrderWithItems = {
  id: string;
  status: string;
  currencyCode: string;
  subtotal: number;
  shippingCost: number;
  taxAmount: number;
  orderTotal: number;
  discountTotal: number;
  paymentMethod: string;
  fullName: string;
  phone: string;
  email: string;
  address: string;
  apartment: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  district: string | null;
  ward: string | null;
  landmark: string | null;
  deliveryZoneName: string | null;
  deliveryLabel: string | null;
  deliveryEstimateFrom: string | null;
  deliveryEstimateTo: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: Array<{
    id: string;
    productId: string;
    variantId: string | null;
    productName: string;
    variantLabel: string | null;
    sku: string | null;
    unitPrice: number;
    compareAtPrice: number | null;
    quantity: number;
    lineTotal: number;
    variantOptions: string | null;
    shippingAmount: number;
    policySnapshot: string | null;
  }>;
};

export async function dbCreateOrder(orderData: any): Promise<OrderWithItems> {
  throw new Error("Database not available in development mode. This should not be called when USE_DB=false");
}

export async function dbGetOrder(id: string): Promise<OrderWithItems | null> {
  throw new Error("Database not available in development mode. This should not be called when USE_DB=false");
}
