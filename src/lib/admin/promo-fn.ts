/**
 * PROMO CODE ADMIN SERVER FUNCTIONS — ADS Wholesaler
 * Safe to import from route files; server-only modules are lazy-imported.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function requirePromo(
  permission: "promos.view" | "promos.create" | "promos.update" | "promos.delete",
) {
  const { requireAdmin, requirePermission } = await import("@/lib/admin/auth.server");
  const admin = await requireAdmin();
  await requirePermission(admin, permission);
  return admin;
}

function genId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// ─── List ─────────────────────────────────────────────────────────────────────

export const listPromos = createServerFn({ method: "GET" })
  .validator(
    z.object({
      page: z.number().int().min(1).default(1),
      limit: z.number().int().min(1).max(100).default(20),
      search: z.string().max(60).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const admin = await requirePromo("promos.view");
    const { db } = await import("@/lib/db/client");
    const {
      vouchers,
      voucherProductRestrictions,
      voucherCategoryRestrictions,
      voucherUserRestrictions,
    } = await import("@/lib/db/schema/promotions");
    const { products, categories } = await import("@/lib/db/schema/catalog");
    const { users } = await import("@/lib/db/schema/users");
    const { eq, or, ilike, desc, sql, and, isNull, inArray } = await import("drizzle-orm");

    const conds = [isNull(vouchers.deletedAt)];
    if (data.search) {
      const q = `%${data.search}%`;
      conds.push(or(ilike(vouchers.code, q), ilike(vouchers.description, q))!);
    }
    const where = and(...conds);
    const [rows, countRow] = await Promise.all([
      db
        .select()
        .from(vouchers)
        .where(where)
        .orderBy(desc(vouchers.createdAt))
        .limit(data.limit)
        .offset((data.page - 1) * data.limit),
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(vouchers)
        .where(where)
        .then((r) => r[0]),
    ]);

    const ids = rows.map((r) => r.id);
    const [prods, cats, usrs] = ids.length
      ? await Promise.all([
          db
            .select({
              voucherId: voucherProductRestrictions.voucherId,
              id: voucherProductRestrictions.productId,
              name: products.name,
            })
            .from(voucherProductRestrictions)
            .leftJoin(products, eq(voucherProductRestrictions.productId, products.id))
            .where(inArray(voucherProductRestrictions.voucherId, ids)),
          db
            .select({
              voucherId: voucherCategoryRestrictions.voucherId,
              id: voucherCategoryRestrictions.categoryId,
              name: categories.label,
            })
            .from(voucherCategoryRestrictions)
            .leftJoin(categories, eq(voucherCategoryRestrictions.categoryId, categories.id))
            .where(inArray(voucherCategoryRestrictions.voucherId, ids)),
          db
            .select({
              voucherId: voucherUserRestrictions.voucherId,
              id: voucherUserRestrictions.userId,
              name: users.name,
              email: users.email,
            })
            .from(voucherUserRestrictions)
            .leftJoin(users, eq(voucherUserRestrictions.userId, users.id))
            .where(inArray(voucherUserRestrictions.voucherId, ids)),
        ])
      : [[], [], []];

    return {
      total: countRow?.n ?? 0,
      can: {
        create: admin.permissions.includes("promos.create"),
        update: admin.permissions.includes("promos.update"),
        delete: admin.permissions.includes("promos.delete"),
      },
      rows: rows.map((v) => ({
        ...v,
        products: prods
          .filter((p) => p.voucherId === v.id)
          .map((p) => ({ id: p.id, label: p.name ?? p.id })),
        categories: cats
          .filter((c) => c.voucherId === v.id)
          .map((c) => ({ id: c.id, label: c.name ?? c.id })),
        users: usrs
          .filter((u) => u.voucherId === v.id)
          .map((u) => ({ id: u.id, label: u.name ?? u.id, sub: u.email ?? "" })),
      })),
    };
  });

// ─── Pickers ──────────────────────────────────────────────────────────────────

export const searchPromoTargets = createServerFn({ method: "GET" })
  .validator(z.object({ kind: z.enum(["products", "categories", "users"]), q: z.string().max(60) }))
  .handler(async ({ data }) => {
    await requirePromo("promos.view");
    const { db } = await import("@/lib/db/client");
    const { and, or, eq, ilike, isNull, asc } = await import("drizzle-orm");
    const q = `%${data.q.trim()}%`;

    if (data.kind === "products") {
      const { products } = await import("@/lib/db/schema/catalog");
      const rows = await db
        .select({ id: products.id, label: products.name, sub: products.sku })
        .from(products)
        .where(and(isNull(products.deletedAt), or(ilike(products.name, q), ilike(products.sku, q))))
        .orderBy(asc(products.name))
        .limit(20);
      return rows.map((r) => ({ id: r.id, label: r.label, sub: r.sub ?? "" }));
    }
    if (data.kind === "categories") {
      const { categories } = await import("@/lib/db/schema/catalog");
      const rows = await db
        .select({ id: categories.id, label: categories.label, sub: categories.slug })
        .from(categories)
        .where(and(isNull(categories.deletedAt), ilike(categories.label, q)))
        .orderBy(asc(categories.navOrder))
        .limit(30);
      return rows;
    }
    const { users } = await import("@/lib/db/schema/users");
    const rows = await db
      .select({ id: users.id, label: users.name, sub: users.email, phone: users.phone })
      .from(users)
      .where(
        and(
          eq(users.role, "customer"),
          isNull(users.deletedAt),
          or(ilike(users.name, q), ilike(users.email, q), ilike(users.phone, q)),
        ),
      )
      .orderBy(asc(users.name))
      .limit(20);
    return rows.map((r) => ({
      id: r.id,
      label: r.label,
      sub: r.phone ? `${r.sub} · ${r.phone}` : r.sub,
    }));
  });

// ─── Save ─────────────────────────────────────────────────────────────────────

export const promoInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3, "At least 3 characters")
      .max(30)
      .regex(/^[A-Za-z0-9_-]+$/, "Letters, numbers, - and _ only"),
    description: z.string().trim().max(200).nullable().optional(),
    type: z.enum(["percent", "fixed", "free_shipping"]),
    value: z.number().min(0),
    appliesTo: z.enum(["all", "products", "categories"]),
    productIds: z.array(z.string()).max(200),
    categoryIds: z.array(z.string()).max(100),
    audience: z.enum(["all", "users"]),
    userIds: z.array(z.string()).max(500),
    minOrderAmount: z.number().min(0).nullable(),
    maxUses: z.number().int().min(1).nullable(),
    perUserLimit: z.number().int().min(1).max(1000),
    /** ISO timestamps (the form converts local time to UTC) */
    validFrom: z.string().datetime().nullable(),
    validUntil: z.string().datetime().nullable(),
    isActive: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.type === "percent" && (v.value <= 0 || v.value > 100)) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: "Percent must be between 1 and 100",
      });
    }
    if (v.type === "fixed" && v.value <= 0) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "Enter an amount above 0" });
    }
    if (v.appliesTo === "products" && v.productIds.length === 0) {
      ctx.addIssue({ code: "custom", path: ["productIds"], message: "Pick at least one product" });
    }
    if (v.appliesTo === "categories" && v.categoryIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["categoryIds"],
        message: "Pick at least one category",
      });
    }
    if (v.audience === "users" && v.userIds.length === 0) {
      ctx.addIssue({ code: "custom", path: ["userIds"], message: "Pick at least one customer" });
    }
    if (v.validFrom && v.validUntil && v.validUntil <= v.validFrom) {
      ctx.addIssue({
        code: "custom",
        path: ["validUntil"],
        message: "Must be after the start date",
      });
    }
  });

export type PromoInput = z.infer<typeof promoInputSchema>;

export const savePromo = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().nullable(), data: promoInputSchema }))
  .handler(async ({ data: { id, data } }) => {
    const admin = await requirePromo(id ? "promos.update" : "promos.create");
    const { db } = await import("@/lib/db/client");
    const {
      vouchers,
      voucherProductRestrictions,
      voucherCategoryRestrictions,
      voucherUserRestrictions,
    } = await import("@/lib/db/schema/promotions");
    const { eq, and, isNull, ne } = await import("drizzle-orm");
    const { isUniqueViolation } = await import("@/lib/db/errors");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");

    const code = data.code.trim().toUpperCase();
    const now = new Date().toISOString();

    const clash = await db
      .select({ id: vouchers.id })
      .from(vouchers)
      .where(
        and(
          eq(vouchers.code, code),
          isNull(vouchers.deletedAt),
          id ? ne(vouchers.id, id) : undefined,
        ),
      )
      .then((r) => r[0]);
    if (clash) throw new Error(`A promo code "${code}" already exists.`);

    const fields = {
      code,
      description: data.description || null,
      type: data.type,
      value: data.type === "free_shipping" ? 0 : data.value,
      appliesTo: data.appliesTo,
      audience: data.audience,
      minOrderAmount: data.minOrderAmount,
      maxUses: data.maxUses,
      perUserLimit: data.perUserLimit,
      validFrom: data.validFrom,
      validUntil: data.validUntil,
      isActive: data.isActive,
      updatedAt: now,
    };

    const voucherId = id ?? genId("promo");
    try {
      await db.transaction(async (tx) => {
        if (id) {
          await tx.update(vouchers).set(fields).where(eq(vouchers.id, id));
        } else {
          await tx.insert(vouchers).values({ ...fields, id: voucherId, createdAt: now });
        }
        await tx
          .delete(voucherProductRestrictions)
          .where(eq(voucherProductRestrictions.voucherId, voucherId));
        await tx
          .delete(voucherCategoryRestrictions)
          .where(eq(voucherCategoryRestrictions.voucherId, voucherId));
        await tx
          .delete(voucherUserRestrictions)
          .where(eq(voucherUserRestrictions.voucherId, voucherId));

        if (data.appliesTo === "products") {
          await tx.insert(voucherProductRestrictions).values(
            [...new Set(data.productIds)].map((productId) => ({
              id: genId("vpr"),
              voucherId,
              productId,
              createdAt: now,
            })),
          );
        }
        if (data.appliesTo === "categories") {
          await tx.insert(voucherCategoryRestrictions).values(
            [...new Set(data.categoryIds)].map((categoryId) => ({
              id: genId("vcr"),
              voucherId,
              categoryId,
              createdAt: now,
            })),
          );
        }
        if (data.audience === "users") {
          await tx.insert(voucherUserRestrictions).values(
            [...new Set(data.userIds)].map((userId) => ({
              id: genId("vur"),
              voucherId,
              userId,
              createdAt: now,
            })),
          );
        }
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new Error(`A promo code "${code}" already exists.`);
      throw e;
    }

    await writeAuditLog({
      userId: admin.id,
      action: id ? "update" : "create",
      resource: "promotions",
      resourceId: voucherId,
      newValue: {
        ...fields,
        productIds: data.productIds,
        categoryIds: data.categoryIds,
        userIds: data.userIds,
      },
    });
    return { success: true, id: voucherId };
  });

export const togglePromoStatus = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), isActive: z.boolean() }))
  .handler(async ({ data }) => {
    const admin = await requirePromo("promos.update");
    const { db } = await import("@/lib/db/client");
    const { vouchers } = await import("@/lib/db/schema/promotions");
    const { eq } = await import("drizzle-orm");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    await db
      .update(vouchers)
      .set({ isActive: data.isActive, updatedAt: new Date().toISOString() })
      .where(eq(vouchers.id, data.id));
    await writeAuditLog({
      userId: admin.id,
      action: "status_change",
      resource: "promotions",
      resourceId: data.id,
      newValue: { isActive: data.isActive },
    });
    return { success: true };
  });

export const archivePromo = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const admin = await requirePromo("promos.delete");
    const { db } = await import("@/lib/db/client");
    const { vouchers } = await import("@/lib/db/schema/promotions");
    const { eq, sql } = await import("drizzle-orm");
    const { writeAuditLog } = await import("@/lib/db/repositories/audit.repo");
    const now = new Date().toISOString();
    // Rename the archived code so the same code can be created again later
    // (the unique index on code includes archived rows).
    await db
      .update(vouchers)
      .set({
        deletedAt: now,
        isActive: false,
        updatedAt: now,
        code: sql`${vouchers.code} || '~' || ${vouchers.id}`,
      })
      .where(eq(vouchers.id, data.id));
    await writeAuditLog({
      userId: admin.id,
      action: "delete",
      resource: "promotions",
      resourceId: data.id,
    });
    return { success: true };
  });

export const getPromoUsage = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    await requirePromo("promos.view");
    const { db } = await import("@/lib/db/client");
    const { voucherUses } = await import("@/lib/db/schema/promotions");
    const { orders } = await import("@/lib/db/schema/commerce");
    const { eq, desc } = await import("drizzle-orm");
    return db
      .select({
        orderId: voucherUses.orderId,
        amount: voucherUses.amount,
        usedAt: voucherUses.usedAt,
        customer: orders.fullName,
        email: orders.email,
        orderTotal: orders.orderTotal,
        status: orders.status,
      })
      .from(voucherUses)
      .leftJoin(orders, eq(voucherUses.orderId, orders.id))
      .where(eq(voucherUses.voucherId, data.id))
      .orderBy(desc(voucherUses.usedAt))
      .limit(100);
  });
