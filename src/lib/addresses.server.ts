/**
 * CUSTOMER ADDRESS BOOK — ADS Wholesaler (SERVER ONLY)
 * Saved delivery addresses ("Home", "Office"…) for signed-in customers.
 * Every function takes the user id from the verified session (never the client)
 * and validates province → district → area against reference data.
 */

import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { customerAddressExt, customerAddresses } from "@/lib/db/schema/index";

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
  /** Ward as a number when it is one */
  wardNumber: number | null;
  /** Listed tole / village (null when typed by the customer) */
  localityId: string | null;
  /** Tole / village name as saved */
  locality: string | null;
  address: string;
  landmark: string | null;
  isDefault: boolean;
  updatedAt: string;
  /** Set when the saved municipality / tole was renamed or removed since — ask to choose again */
  outdated: string | null;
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
  wardNumber?: number | null | undefined;
  localityId?: string | null | undefined;
  localityName?: string | null | undefined;
  address: string;
  landmark: string | null;
  isDefault?: boolean | undefined;
};

const MAX_ADDRESSES = 20;

function toSaved(
  r: typeof customerAddresses.$inferSelect,
  ext?: { localityId: string | null; locality: string | null },
): SavedAddress {
  const wardNumber = /^\d{1,2}$/.test(r.ward?.trim() ?? "") ? Number(r.ward) : null;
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
    wardNumber,
    localityId: ext?.localityId ?? null,
    locality: ext?.locality ?? null,
    address: r.address,
    landmark: r.landmark,
    isDefault: r.isDefault,
    updatedAt: r.updatedAt,
    outdated: null,
  };
}

/**
 * Point saved rows at today's reference data: rows saved before a municipality
 * was imported get its id back (matched by name in the same district), and
 * rows whose municipality / tole was deactivated are flagged — the saved text
 * itself is never rewritten.
 */
async function withCurrentReference(list: SavedAddress[]): Promise<SavedAddress[]> {
  if (list.length === 0) return list;
  const repo = await import("@/lib/db/repositories/locations.repo");
  const { looseKey } = await import("@/lib/location-search");
  const ref = await repo.getLocationReference();
  const byId = new Map(ref.areas.map((a) => [a.id, a]));
  return Promise.all(
    list.map(async (a) => {
      let { areaId } = a;
      let outdated: string | null = null;
      if (!areaId && a.districtId) {
        const k = looseKey(a.area);
        areaId =
          ref.areas.find(
            (x) =>
              x.isActive &&
              x.districtId === a.districtId &&
              [x.name, ...x.aliases].some((n) => looseKey(n) === k),
          )?.id ?? null;
      } else if (areaId) {
        const area = byId.get(areaId);
        if (!area || !area.isActive) {
          outdated = `${a.area} is no longer listed — please choose the municipality again.`;
          areaId = null;
        }
      }
      let { localityId } = a;
      if (localityId) {
        const l = await repo.getLocality(localityId);
        if (!l || !l.isActive) {
          outdated ??= `${a.locality ?? "The tole"} is no longer listed — choose or type it again.`;
          localityId = null;
        } else if (l.id !== localityId) localityId = l.id; // merged into another record
      }
      return { ...a, areaId, localityId, outdated };
    }),
  );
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
  const { addressSchemaReady } = await import("@/lib/db/repositories/locations.repo");
  const ext =
    rows.length > 0 && (await addressSchemaReady())
      ? await db
          .select()
          .from(customerAddressExt)
          .where(
            inArray(
              customerAddressExt.id,
              rows.map((r) => r.id),
            ),
          )
      : [];
  const extById = new Map(ext.map((e) => [e.id, e]));
  return withCurrentReference(rows.map((r) => toSaved(r, extById.get(r.id))));
}

/** Create (id = null) or update one of the user's addresses. */
export async function saveCustomerAddress(
  userId: string,
  id: string | null,
  input: AddressInput,
): Promise<{ ok: true; address: SavedAddress } | { ok: false; error: string }> {
  const repo = await import("@/lib/db/repositories/locations.repo");
  const legacy = /^\D*(\d{1,2})\D*$/.exec(input.ward?.trim() ?? "");
  const resolved = await repo.resolveAddress({
    provinceId: input.provinceId,
    districtId: input.districtId,
    areaId: input.areaId,
    wardNumber: input.wardNumber ?? (legacy ? Number(legacy[1]) : null),
    localityId: input.localityId ?? null,
    localityName: input.localityName ?? null,
  });
  if (!resolved.ok) return { ok: false, error: resolved.error };
  const loc = resolved.address;
  const ready = await repo.addressSchemaReady();
  const area = loc.area ?? input.areaName?.trim() ?? "";
  if (!area) return { ok: false, error: "Please choose your municipality / rural municipality." };
  // Official municipalities still only in the bundled list: written to the
  // database first after the upgrade; before it only the name is kept (text).
  let areaId = loc.areaId;
  if (areaId && !loc.areaStored) {
    if (ready) {
      const a = (await repo.getLocationReference()).areas.find((x) => x.id === areaId);
      if (a) {
        await repo.saveLocalLevel(a.id, {
          districtId: a.districtId,
          name: a.name,
          nameNe: a.nameNe,
          type: a.type as "municipality",
          code: a.code,
          aliases: a.aliases,
          wardCount: a.wardCount,
          isActive: a.isActive,
          verification: a.verification === "verified" ? "verified" : "unverified",
        });
      }
    } else areaId = null;
  }
  // Before the upgrade there is no tole column — keep the tole in the address line
  const street =
    !ready && loc.locality && !input.address.toLowerCase().includes(loc.locality.toLowerCase())
      ? `${loc.locality}, ${input.address.trim()}`.slice(0, 300)
      : input.address.trim();
  const ward = loc.wardNumber ? String(loc.wardNumber) : input.ward?.trim() || null;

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
          norm(a.address) === norm(street) &&
          norm(a.ward) === norm(ward) &&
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
    address: street,
    apartment: null,
    city: area,
    state: loc.province,
    postalCode: "",
    country: "Nepal",
    provinceId: loc.provinceId,
    districtId: loc.districtId,
    areaId,
    district: loc.district,
    ward,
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
    if (ready) {
      await tx
        .update(customerAddressExt)
        .set({ localityId: loc.localityId, locality: loc.locality })
        .where(eq(customerAddressExt.id, savedId));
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
