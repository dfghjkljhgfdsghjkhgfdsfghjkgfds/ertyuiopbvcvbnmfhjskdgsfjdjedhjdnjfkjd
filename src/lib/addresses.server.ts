/**
 * CUSTOMER ADDRESS BOOK — LightMart (SERVER ONLY)
 * Saved delivery addresses ("Home", "Office"…) for signed-in customers.
 * Every function takes the user id from the verified session (never the client)
 * and validates province → district → area against reference data.
 */

import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { customerAddresses } from "@/lib/db/schema/index";

export type SavedAddress = {
  id: string;
  label: string | null;
  fullName: string;
  phone: string;
  email: string | null;
  provinceId: string | null;
  province: string;
  districtId: string | null;
  district: string | null;
  areaId: string | null;
  area: string;
  ward: string | null;
  address: string;
  landmark: string | null;
  isDefault: boolean;
  updatedAt: string;
};

export type AddressInput = {
  label?: string | null | undefined;
  fullName: string;
  phone: string;
  email?: string | null | undefined;
  provinceId: string;
  districtId: string;
  areaId: string | null;
  areaName: string | null;
  ward: string | null;
  address: string;
  landmark: string | null;
  isDefault?: boolean | undefined;
};

const MAX_ADDRESSES = 20;

function toSaved(r: typeof customerAddresses.$inferSelect): SavedAddress {
  return {
    id: r.id,
    label: r.label,
    fullName: r.fullName,
    phone: r.phone,
    email: r.email,
    provinceId: r.provinceId,
    province: r.state,
    districtId: r.districtId,
    district: r.district,
    areaId: r.areaId,
    area: r.city,
    ward: r.ward,
    address: r.address,
    landmark: r.landmark,
    isDefault: r.isDefault,
    updatedAt: r.updatedAt,
  };
}

export async function listCustomerAddresses(userId: string): Promise<SavedAddress[]> {
  const rows = await db
    .select()
    .from(customerAddresses)
    .where(and(eq(customerAddresses.userId, userId), isNull(customerAddresses.deletedAt)))
    .orderBy(
      desc(customerAddresses.isDefault),
      desc(customerAddresses.updatedAt),
      asc(customerAddresses.id),
    );
  return rows.map(toSaved);
}

/** Create (id = null) or update one of the user's addresses. */
export async function saveCustomerAddress(
  userId: string,
  id: string | null,
  input: AddressInput,
): Promise<{ ok: true; address: SavedAddress } | { ok: false; error: string }> {
  const { dbResolveLocation } = await import("@/lib/db/repositories/shipping.repo");
  const resolved = await dbResolveLocation(input);
  if (!resolved.ok) return { ok: false, error: resolved.error };
  const loc = resolved.location;
  const area = loc.area ?? input.areaName?.trim() ?? "";
  if (!area) return { ok: false, error: "Please enter your municipality / area." };

  const existing = await listCustomerAddresses(userId);
  if (id && !existing.some((a) => a.id === id)) return { ok: false, error: "Address not found." };
  if (!id && existing.length >= MAX_ADDRESSES) {
    return { ok: false, error: `You can save up to ${MAX_ADDRESSES} addresses.` };
  }
  // Same address saved again → update it instead of creating a duplicate.
  const norm = (v: string | null | undefined) => (v ?? "").trim().toLowerCase();
  const duplicate = !id
    ? existing.find(
        (a) =>
          a.districtId === loc.districtId &&
          norm(a.area) === norm(area) &&
          norm(a.address) === norm(input.address) &&
          norm(a.ward) === norm(input.ward) &&
          a.phone.replace(/\D/g, "") === input.phone.replace(/\D/g, ""),
      )
    : undefined;
  const targetId = id ?? duplicate?.id ?? null;
  const makeDefault = input.isDefault || existing.length === 0;

  const now = new Date().toISOString();
  const row = {
    label: input.label?.trim() || null,
    fullName: input.fullName.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || null,
    address: input.address.trim(),
    apartment: null,
    city: area,
    state: loc.province,
    postalCode: "",
    country: "Nepal",
    provinceId: loc.provinceId,
    districtId: loc.districtId,
    areaId: loc.areaId,
    district: loc.district,
    ward: input.ward?.trim() || null,
    landmark: input.landmark?.trim() || null,
    updatedAt: now,
  };

  const savedId =
    targetId ?? `addr_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  await db.transaction(async (tx) => {
    if (makeDefault) {
      await tx
        .update(customerAddresses)
        .set({ isDefault: false })
        .where(
          and(eq(customerAddresses.userId, userId), sql`${customerAddresses.id} <> ${savedId}`),
        );
    }
    if (targetId) {
      await tx
        .update(customerAddresses)
        .set({ ...row, ...(makeDefault ? { isDefault: true } : {}) })
        .where(and(eq(customerAddresses.id, targetId), eq(customerAddresses.userId, userId)));
    } else {
      await tx
        .insert(customerAddresses)
        .values({ ...row, id: savedId, userId, isDefault: makeDefault, createdAt: now });
    }
  });
  const saved = (await listCustomerAddresses(userId)).find((a) => a.id === savedId);
  return saved ? { ok: true, address: saved } : { ok: false, error: "Could not save address." };
}

export async function deleteCustomerAddress(userId: string, id: string): Promise<void> {
  const now = new Date().toISOString();
  const [row] = await db
    .update(customerAddresses)
    .set({ deletedAt: now, isDefault: false, updatedAt: now })
    .where(and(eq(customerAddresses.id, id), eq(customerAddresses.userId, userId)))
    .returning({ wasDefault: customerAddresses.isDefault });
  if (!row) return;
  // Keep a default address when one remains.
  const [next] = await listCustomerAddresses(userId);
  if (next && !next.isDefault) await setDefaultCustomerAddress(userId, next.id);
}

export async function setDefaultCustomerAddress(userId: string, id: string): Promise<boolean> {
  const owned = (await listCustomerAddresses(userId)).some((a) => a.id === id);
  if (!owned) return false;
  await db.transaction(async (tx) => {
    await tx
      .update(customerAddresses)
      .set({ isDefault: false })
      .where(eq(customerAddresses.userId, userId));
    await tx
      .update(customerAddresses)
      .set({ isDefault: true })
      .where(and(eq(customerAddresses.id, id), eq(customerAddresses.userId, userId)));
  });
  return true;
}
