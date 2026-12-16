import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { PERMISSIONS, OWNER_ROLE, STAFF_ROLE } from "@/lib/permissions";
import { normalizePhone } from "@/lib/phone";
import { recordAudit } from "@/lib/audit";

export type ProductInput = {
  name: string;
  slug: string;
  shortDescription?: string | null;
  description?: string | null;
  brandLabel?: string | null;
  fabricDetails?: string | null;
  fitDescription?: string | null;
  careInstructions?: string | null;
  measurementGuide?: string | null;
  manufacturer?: string | null;
  countryOfOrigin?: string | null;
  warrantyDetails?: string | null;
  basePricePaisa: number;
  compareAtPaisa?: number | null;
  status: "draft" | "active" | "archived";
  categoryIds: string[];
  audienceCodes: string[];
};

async function linkTaxonomy(
  tx: Prisma.TransactionClient,
  productId: bigint,
  input: ProductInput
) {
  if (input.categoryIds.length) {
    const categories = await tx.category.findMany({
      where: { publicId: { in: input.categoryIds } }
    });
    if (categories.length !== input.categoryIds.length) {
      throw errors.badRequest("One or more categories do not exist");
    }
    await tx.productCategory.createMany({
      data: categories.map((category, index) => ({
        productId,
        categoryId: category.id,
        isPrimary: index === 0
      }))
    });
  }
  if (input.audienceCodes.length) {
    const audiences = await tx.audienceSegment.findMany({
      where: { code: { in: input.audienceCodes } }
    });
    if (audiences.length !== input.audienceCodes.length) {
      throw errors.badRequest("One or more audience segments do not exist");
    }
    await tx.productAudience.createMany({
      data: audiences.map((audience) => ({ productId, audienceId: audience.id }))
    });
  }
}

export async function createProduct(adminId: bigint, input: ProductInput) {
  const duplicate = await prisma.product.findUnique({ where: { slug: input.slug } });
  if (duplicate) throw errors.conflict("A product with this slug already exists");
  if (input.status === "active") {
    throw errors.badRequest("Add at least one variant before publishing a product");
  }
  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        name: input.name,
        slug: input.slug,
        shortDescription: input.shortDescription ?? null,
        description: input.description ?? null,
        brandLabel: input.brandLabel ?? null,
        fabricDetails: input.fabricDetails ?? null,
        fitDescription: input.fitDescription ?? null,
        careInstructions: input.careInstructions ?? null,
        measurementGuide: input.measurementGuide ?? null,
        manufacturer: input.manufacturer ?? null,
        countryOfOrigin: input.countryOfOrigin ?? null,
        warrantyDetails: input.warrantyDetails ?? null,
        basePricePaisa: BigInt(input.basePricePaisa),
        compareAtPaisa: input.compareAtPaisa ? BigInt(input.compareAtPaisa) : null,
        status: input.status,
        publishedAt: input.status === "active" ? new Date() : null
      }
    });
    await linkTaxonomy(tx, created.id, input);
    return created;
  });
  await recordAudit({
    actorUserId: adminId,
    action: "product.created",
    entityType: "product",
    entityId: product.publicId,
    after: { name: product.name, status: product.status }
  });
  return { id: product.publicId, slug: product.slug };
}

export async function updateProduct(adminId: bigint, publicId: string, input: ProductInput) {
  const existing = await prisma.product.findUnique({ where: { publicId } });
  if (!existing) throw errors.notFound("Product not found");
  const slugOwner = await prisma.product.findUnique({ where: { slug: input.slug } });
  if (slugOwner && slugOwner.id !== existing.id) {
    throw errors.conflict("A product with this slug already exists");
  }
  const product = await prisma.$transaction(async (tx) => {
    const updated = await tx.product.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        slug: input.slug,
        shortDescription: input.shortDescription ?? null,
        description: input.description ?? null,
        brandLabel: input.brandLabel ?? null,
        fabricDetails: input.fabricDetails ?? null,
        fitDescription: input.fitDescription ?? null,
        careInstructions: input.careInstructions ?? null,
        measurementGuide: input.measurementGuide ?? null,
        manufacturer: input.manufacturer ?? null,
        countryOfOrigin: input.countryOfOrigin ?? null,
        warrantyDetails: input.warrantyDetails ?? null,
        basePricePaisa: BigInt(input.basePricePaisa),
        compareAtPaisa: input.compareAtPaisa ? BigInt(input.compareAtPaisa) : null,
        status: input.status,
        publishedAt:
          input.status === "active" ? existing.publishedAt ?? new Date() : existing.publishedAt,
        archivedAt: input.status === "archived" ? existing.archivedAt ?? new Date() : null
      }
    });
    await tx.productCategory.deleteMany({ where: { productId: existing.id } });
    await tx.productAudience.deleteMany({ where: { productId: existing.id } });
    await linkTaxonomy(tx, existing.id, input);
    return updated;
  });
  await recordAudit({
    actorUserId: adminId,
    action: "product.updated",
    entityType: "product",
    entityId: product.publicId,
    before: { status: existing.status },
    after: { status: product.status }
  });
  return { id: product.publicId };
}

export async function publishProduct(adminId: bigint, publicId: string) {
  const product = await prisma.product.findUnique({
    where: { publicId },
    include: { variants: { include: { inventory: true } }, images: true }
  });
  if (!product) throw errors.notFound("Product not found");
  const purchasable = product.variants.some(
    (variant) =>
      variant.isActive && (variant.inventory?.onHandQty ?? 0) - (variant.inventory?.reservedQty ?? 0) > 0
  );
  if (!purchasable) {
    throw errors.conflict("Add at least one in-stock active variant before publishing");
  }
  if (!product.images.length) throw errors.conflict("Add a product image before publishing");
  await prisma.product.update({
    where: { id: product.id },
    data: { status: "active", publishedAt: new Date(), archivedAt: null }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "product.published",
    entityType: "product",
    entityId: product.publicId
  });
  return { status: "active" };
}

export async function archiveProduct(adminId: bigint, publicId: string) {
  const product = await prisma.product.findUnique({ where: { publicId } });
  if (!product) throw errors.notFound("Product not found");
  await prisma.product.update({
    where: { id: product.id },
    data: { status: "archived", archivedAt: new Date() }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "product.archived",
    entityType: "product",
    entityId: product.publicId
  });
  return { status: "archived" };
}

export async function createVariant(
  adminId: bigint,
  productPublicId: string,
  input: {
    sku: string;
    sizeCode?: string | null;
    colorCode?: string | null;
    materialCode?: string | null;
    priceOverridePaisa?: number | null;
    initialStock: number;
  }
) {
  const product = await prisma.product.findUnique({ where: { publicId: productPublicId } });
  if (!product) throw errors.notFound("Product not found");
  const skuOwner = await prisma.productVariant.findUnique({ where: { sku: input.sku } });
  if (skuOwner) throw errors.conflict("A variant with this SKU already exists");

  const [size, color, material] = await Promise.all([
    input.sizeCode
      ? prisma.sizeOption.findUnique({ where: { code: input.sizeCode } })
      : Promise.resolve(null),
    input.colorCode
      ? prisma.colorOption.findUnique({ where: { code: input.colorCode } })
      : Promise.resolve(null),
    input.materialCode
      ? prisma.materialOption.findUnique({ where: { code: input.materialCode } })
      : Promise.resolve(null)
  ]);
  if (input.sizeCode && !size) throw errors.badRequest("Unknown size option");
  if (input.colorCode && !color) throw errors.badRequest("Unknown colour option");
  if (input.materialCode && !material) throw errors.badRequest("Unknown material option");

  const duplicate = await prisma.productVariant.findFirst({
    where: {
      productId: product.id,
      sizeOptionId: size?.id ?? null,
      colorOptionId: color?.id ?? null,
      materialOptionId: material?.id ?? null
    }
  });
  if (duplicate) throw errors.conflict("This size/colour/material combination already exists");

  const variant = await prisma.$transaction(async (tx) => {
    const created = await tx.productVariant.create({
      data: {
        productId: product.id,
        sku: input.sku,
        sizeOptionId: size?.id ?? null,
        colorOptionId: color?.id ?? null,
        materialOptionId: material?.id ?? null,
        priceOverridePaisa:
          input.priceOverridePaisa !== undefined && input.priceOverridePaisa !== null
            ? BigInt(input.priceOverridePaisa)
            : null
      }
    });
    await tx.inventory.create({
      data: { variantId: created.id, onHandQty: input.initialStock }
    });
    if (input.initialStock > 0) {
      await tx.stockMovement.create({
        data: {
          variantId: created.id,
          movementType: "purchase_receipt",
          quantityDelta: input.initialStock,
          note: "Initial stock",
          performedBy: adminId
        }
      });
    }
    return created;
  });
  await recordAudit({
    actorUserId: adminId,
    action: "variant.created",
    entityType: "variant",
    entityId: variant.publicId,
    after: { sku: variant.sku, initialStock: input.initialStock }
  });
  return { id: variant.publicId, sku: variant.sku };
}

export async function updateVariant(
  adminId: bigint,
  variantPublicId: string,
  input: { priceOverridePaisa?: number | null; isActive?: boolean }
) {
  const variant = await prisma.productVariant.findUnique({ where: { publicId: variantPublicId } });
  if (!variant) throw errors.notFound("Variant not found");
  await prisma.productVariant.update({
    where: { id: variant.id },
    data: {
      ...(input.priceOverridePaisa !== undefined
        ? {
            priceOverridePaisa:
              input.priceOverridePaisa === null ? null : BigInt(input.priceOverridePaisa)
          }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {})
    }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "variant.updated",
    entityType: "variant",
    entityId: variant.publicId,
    after: input
  });
  return { status: "updated" };
}

export async function addProductImage(
  adminId: bigint,
  productPublicId: string,
  input: { storageKey: string; imageUrl?: string | null; altText?: string | null; isPrimary?: boolean }
) {
  const product = await prisma.product.findUnique({ where: { publicId: productPublicId } });
  if (!product) throw errors.notFound("Product not found");
  if (!/^[a-zA-Z0-9/_.-]+$/.test(input.storageKey)) {
    throw errors.badRequest("Invalid storage key");
  }
  const existing = await prisma.productImage.findUnique({ where: { storageKey: input.storageKey } });
  if (existing) throw errors.conflict("This image is already attached");
  if (input.isPrimary) {
    await prisma.productImage.updateMany({
      where: { productId: product.id, isPrimary: true },
      data: { isPrimary: false }
    });
  }
  const image = await prisma.productImage.create({
    data: {
      productId: product.id,
      storageKey: input.storageKey,
      imageUrl: input.imageUrl ?? null,
      altText: input.altText ?? null,
      isPrimary: input.isPrimary ?? true
    }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "product.image_added",
    entityType: "product",
    entityId: product.publicId,
    after: { imageId: image.publicId }
  });
  return { id: image.publicId };
}

export async function listAdminProducts(q?: string) {
  return prisma.product.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { slug: { contains: q, mode: "insensitive" } }
          ]
        }
      : {},
    include: {
      images: { take: 1 },
      _count: { select: { variants: true } },
      variants: { include: { inventory: true } }
    },
    orderBy: { createdAt: "desc" },
    take: 200
  });
}

export async function createCategory(
  adminId: bigint,
  input: {
    name: string;
    slug: string;
    description?: string | null;
    parentId?: string | null;
    sortOrder: number;
    isActive: boolean;
  }
) {
  const duplicate = await prisma.category.findUnique({ where: { slug: input.slug } });
  if (duplicate) throw errors.conflict("A category with this slug already exists");
  let parentId: bigint | null = null;
  if (input.parentId) {
    const parent = await prisma.category.findUnique({ where: { publicId: input.parentId } });
    if (!parent) throw errors.badRequest("Parent category not found");
    parentId = parent.id;
  }
  const category = await prisma.category.create({
    data: {
      name: input.name,
      slug: input.slug,
      description: input.description ?? null,
      parentId,
      sortOrder: input.sortOrder,
      isActive: input.isActive
    }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "category.created",
    entityType: "category",
    entityId: category.publicId
  });
  return { id: category.publicId };
}

export async function updateCategory(
  adminId: bigint,
  publicId: string,
  input: { name?: string; slug?: string; description?: string | null; isActive?: boolean; sortOrder?: number }
) {
  const category = await prisma.category.findUnique({ where: { publicId } });
  if (!category) throw errors.notFound("Category not found");
  await prisma.category.update({
    where: { id: category.id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.slug !== undefined ? { slug: input.slug } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {})
    }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "category.updated",
    entityType: "category",
    entityId: category.publicId
  });
  return { status: "updated" };
}

export async function listAdminCategories() {
  return prisma.category.findMany({
    include: { _count: { select: { products: true } }, parent: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
  });
}

export async function dashboardSummary(viewerId?: bigint) {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const since30 = new Date(now.getTime() - 29 * 86_400_000);
  // Three small waves instead of one wide Promise.all: the dashboard never
  // holds more than five pool connections, which keeps it stable on the small
  // connection limits used by managed and Prisma Dev databases.
  const [ordersToday, revenueMonth, pendingOrders, paidOrders, lowStock] = await Promise.all([
    prisma.order.count({ where: { placedAt: { gte: startOfDay } } }),
    prisma.order.aggregate({
      where: { placedAt: { gte: startOfMonth }, status: { notIn: ["cancelled", "returned"] } },
      _sum: { grandTotalPaisa: true }
    }),
    prisma.order.count({ where: { status: "pending" } }),
    prisma.payment.count({ where: { status: "paid" } }),
    prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint AS count FROM inventory WHERE on_hand_qty - reserved_qty <= 3
    `
  ]);

  const [openReturns, openComplaints, recentOrders, topProducts, paymentBreakdown] =
    await Promise.all([
      prisma.returnRequest.count({
        where: { status: { notIn: ["completed", "rejected", "cancelled"] } }
      }),
      prisma.complaint.count({ where: { status: { notIn: ["resolved", "closed"] } } }),
      prisma.order.findMany({
        include: { user: true, payments: true },
        orderBy: { createdAt: "desc" },
        take: 8
      }),
      prisma.orderItem.groupBy({
        by: ["productName"],
        _sum: { quantity: true, lineTotalPaisa: true },
        orderBy: { _sum: { quantity: "desc" } },
        take: 5
      }),
      prisma.payment.groupBy({
        by: ["method"],
        _count: { _all: true },
        _sum: { amountPaisa: true },
        where: { status: { in: ["paid", "partially_refunded", "refunded"] } }
      })
    ]);

  const [ordersMonth, salesRows, refunds30, lowStockRows, pendingList] = await Promise.all([
    prisma.order.count({ where: { placedAt: { gte: startOfMonth } } }),
    prisma.$queryRaw<{ day: string; orders: bigint; gross: bigint }[]>`
      SELECT to_char(day, 'YYYY-MM-DD') AS day,
             COALESCE(COUNT(o.id), 0)::bigint AS orders,
             COALESCE(SUM(o.grand_total_paisa), 0)::bigint AS gross
        FROM generate_series(
               date_trunc('day', now()) - interval '29 days',
               date_trunc('day', now()),
               interval '1 day'
             ) AS day
        LEFT JOIN orders o
               ON date_trunc('day', o.placed_at) = day AND o.status <> 'cancelled'
       GROUP BY day ORDER BY day
    `,
    prisma.refund.aggregate({
      where: { status: "completed", completedAt: { gte: since30 } },
      _sum: { amountPaisa: true }
    }),
    prisma.$queryRaw<
      { sku: string; product: string; slug: string; available: number }[]
    >`
      SELECT v.sku,
             p.name AS product,
             p.slug,
             (i.on_hand_qty - i.reserved_qty)::int AS available
        FROM inventory i
        JOIN product_variants v ON v.id = i.variant_id
        JOIN products p ON p.id = v.product_id
       WHERE i.on_hand_qty - i.reserved_qty <= 3
       ORDER BY available ASC, p.name ASC
       LIMIT 5
    `,
    prisma.order.findMany({
      where: { status: "pending" },
      include: { user: true },
      orderBy: { placedAt: "asc" },
      take: 5
    })
  ]);
  const salesTrend = salesRows.map((row) => ({
    day: row.day,
    orders: Number(row.orders),
    grossPaisa: Number(row.gross)
  }));
  const gross30Paisa = salesTrend.reduce((sum, row) => sum + row.grossPaisa, 0);
  const orders30 = salesTrend.reduce((sum, row) => sum + row.orders, 0);
  const refund30Paisa = Number(refunds30._sum.amountPaisa ?? 0);

  const unreadNewOrders = viewerId
    ? await prisma.notification.count({
        where: { userId: viewerId, type: "order.new", readAt: null }
      })
    : 0;
  const newOrderAlerts = viewerId
    ? (
        await prisma.notification.findMany({
          where: { userId: viewerId, type: "order.new", readAt: null },
          orderBy: { createdAt: "desc" },
          take: 5
        })
      ).map((alert) => ({
        id: alert.publicId,
        title: alert.title,
        body: alert.body,
        data: alert.data,
        createdAt: alert.createdAt.toISOString()
      }))
    : [];

  return {
    ordersToday,
    revenueMonthPaisa: Number(revenueMonth._sum.grandTotalPaisa ?? 0),
    ordersMonth,
    pendingOrders,
    paidOrders,
    lowStockCount: Number((lowStock[0]?.count ?? 0n).toString()),
    openReturns,
    openComplaints,
    recentOrders,
    topProducts,
    paymentBreakdown,
    gross30Paisa,
    refund30Paisa,
    net30Paisa: gross30Paisa - refund30Paisa,
    orders30,
    salesTrend,
    lowStockItems: lowStockRows,
    pendingOrderList: pendingList,
    unreadNewOrders,
    newOrderAlerts
  };
}

export async function salesReport(from: Date, to: Date) {
  const [orders, refunds, byDay] = await Promise.all([
    prisma.order.findMany({
      where: { placedAt: { gte: from, lte: to }, status: { notIn: ["cancelled"] } },
      include: { payments: true, items: true }
    }),
    prisma.refund.aggregate({
      where: { status: "completed", completedAt: { gte: from, lte: to } },
      _sum: { amountPaisa: true }
    }),
    prisma.$queryRaw<{ day: Date; orders: bigint; gross: bigint }[]>`
      SELECT date_trunc('day', placed_at) AS day,
             COUNT(*)::bigint AS orders,
             COALESCE(SUM(grand_total_paisa), 0)::bigint AS gross
        FROM orders
       WHERE placed_at >= ${from} AND placed_at <= ${to} AND status <> 'cancelled'
       GROUP BY 1 ORDER BY 1
    `
  ]);
  const gross = orders.reduce((sum, order) => sum + Number(order.grandTotalPaisa), 0);
  const discounts = orders.reduce((sum, order) => sum + Number(order.discountPaisa), 0);
  return {
    orderCount: orders.length,
    grossPaisa: gross,
    discountPaisa: discounts,
    refundPaisa: Number(refunds._sum.amountPaisa ?? 0),
    netPaisa: gross - Number(refunds._sum.amountPaisa ?? 0),
    series: byDay.map((row) => ({
      day: row.day.toISOString().slice(0, 10),
      orders: Number(row.orders),
      grossPaisa: Number(row.gross)
    }))
  };
}

export async function productReport() {
  return prisma.orderItem.groupBy({
    by: ["productName", "sku"],
    _sum: { quantity: true, lineTotalPaisa: true },
    orderBy: { _sum: { lineTotalPaisa: "desc" } },
    take: 50
  });
}

/** Courier spend and COD exposure, grouped by courier. */
export async function courierExpenseReport() {
  const [couriers, grouped] = await Promise.all([
    prisma.courier.findMany({ orderBy: { name: "asc" } }),
    prisma.shipment.groupBy({
      by: ["courierId"],
      _count: { _all: true },
      _sum: { shippingFeePaisa: true, codAmountPaisa: true }
    })
  ]);
  return couriers.map((courier) => {
    const row = grouped.find((entry) => entry.courierId === courier.id);
    return {
      courier: courier.name,
      code: courier.code,
      shipments: row?._count._all ?? 0,
      shippingFeePaisa: Number(row?._sum.shippingFeePaisa ?? 0),
      codAmountPaisa: Number(row?._sum.codAmountPaisa ?? 0)
    };
  });
}

export async function inventoryReport() {
  const rows = await prisma.inventory.findMany({
    include: { variant: { include: { product: true, size: true, color: true } } },
    orderBy: { onHandQty: "asc" }
  });
  return rows.map((row) => ({
    sku: row.variant.sku,
    product: row.variant.product.name,
    options: [row.variant.size?.label, row.variant.color?.name].filter(Boolean).join(" / "),
    onHand: row.onHandQty,
    reserved: row.reservedQty,
    available: row.onHandQty - row.reservedQty,
    valuePaisa:
      (row.onHandQty - row.reservedQty) *
      Number(row.variant.priceOverridePaisa ?? row.variant.product.basePricePaisa)
  }));
}

export async function listStaff() {
  return prisma.user.findMany({
    where: { roles: { some: { role: { code: { in: [OWNER_ROLE, STAFF_ROLE] } } } } },
    include: { roles: { include: { role: true } } },
    orderBy: { createdAt: "asc" }
  });
}

export async function createStaff(
  adminId: bigint,
  input: { phone: string; displayName: string; roleCodes: string[] }
) {
  const phone = normalizePhone(input.phone);
  const roles = await prisma.role.findMany({ where: { code: { in: input.roleCodes } } });
  if (roles.length !== input.roleCodes.length) throw errors.badRequest("Unknown role");
  if (roles.some((role) => role.code === OWNER_ROLE) && !roles.length) {
    throw errors.badRequest("Invalid role assignment");
  }
  const user = await prisma.user.upsert({
    where: { phone },
    create: { phone, displayName: input.displayName, isActive: true },
    update: { displayName: input.displayName, isActive: true }
  });
  for (const role of roles) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      create: { userId: user.id, roleId: role.id, assignedBy: adminId },
      update: {}
    });
  }
  await recordAudit({
    actorUserId: adminId,
    action: "staff.created",
    entityType: "user",
    entityId: user.publicId,
    after: { roles: input.roleCodes }
  });
  return { id: user.publicId };
}

export async function setStaffRoles(adminId: bigint, userPublicId: string, roleCodes: string[]) {
  const user = await prisma.user.findUnique({
    where: { publicId: userPublicId },
    include: { roles: { include: { role: true } } }
  });
  if (!user) throw errors.notFound("Staff member not found");
  const roles = await prisma.role.findMany({ where: { code: { in: roleCodes } } });
  if (roles.length !== roleCodes.length) throw errors.badRequest("Unknown role");

  const wasOwner = user.roles.some((entry) => entry.role.code === OWNER_ROLE);
  const willBeOwner = roles.some((role) => role.code === OWNER_ROLE);
  if (wasOwner && !willBeOwner) {
    const owners = await prisma.userRole.count({
      where: { role: { code: OWNER_ROLE }, user: { isActive: true } }
    });
    if (owners <= 1) throw errors.conflict("The last active owner cannot be demoted");
  }

  await prisma.$transaction(async (tx) => {
    await tx.userRole.deleteMany({ where: { userId: user.id } });
    for (const role of roles) {
      await tx.userRole.create({
        data: { userId: user.id, roleId: role.id, assignedBy: adminId }
      });
    }
    await tx.user.update({ where: { id: user.id }, data: { isActive: true } });
  });
  await recordAudit({
    actorUserId: adminId,
    action: "staff.roles_changed",
    entityType: "user",
    entityId: user.publicId,
    before: { roles: user.roles.map((entry) => entry.role.code) },
    after: { roles: roleCodes }
  });
  return { status: "updated" };
}

export async function listRoles() {
  return prisma.role.findMany({
    include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } },
    orderBy: { code: "asc" }
  });
}

/**
 * Deactivates a staff account, revoking every live session. Guards: an admin
 * cannot deactivate themselves, and the last active owner cannot be removed.
 */
export async function deactivateStaff(adminId: bigint, userPublicId: string) {
  const user = await prisma.user.findUnique({
    where: { publicId: userPublicId },
    include: { roles: { include: { role: true } } }
  });
  if (!user) throw errors.notFound("Staff member not found");
  if (user.id === adminId) {
    throw errors.badRequest("You cannot deactivate your own account");
  }
  const codes = user.roles.map((entry) => entry.role.code);
  if (!codes.includes(OWNER_ROLE) && !codes.includes(STAFF_ROLE)) {
    throw errors.badRequest("This account is not a staff member");
  }
  if (codes.includes(OWNER_ROLE) && user.isActive) {
    const owners = await prisma.userRole.count({
      where: { role: { code: OWNER_ROLE }, user: { isActive: true } }
    });
    if (owners <= 1) throw errors.conflict("The last active owner cannot be deactivated");
  }

  await prisma.$transaction([
    prisma.userSession.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() }
    }),
    prisma.user.update({
      where: { id: user.id },
      data: { isActive: false, deactivatedAt: new Date() }
    })
  ]);
  await recordAudit({
    actorUserId: adminId,
    action: "staff.deactivated",
    entityType: "user",
    entityId: user.publicId,
    before: { roles: codes },
    after: { isActive: false }
  });
  return { status: "deactivated" };
}

export async function createRole(
  adminId: bigint,
  input: { code: string; name: string; description?: string | null; permissions: string[] }
) {
  const unknown = input.permissions.filter(
    (permission) => !PERMISSIONS.includes(permission as never)
  );
  if (unknown.length) throw errors.badRequest(`Unknown permissions: ${unknown.join(", ")}`);
  const existing = await prisma.role.findUnique({ where: { code: input.code } });
  if (existing) throw errors.conflict("A role with this code already exists");
  const permissions = await prisma.permission.findMany({
    where: { code: { in: input.permissions } }
  });
  const role = await prisma.role.create({
    data: {
      code: input.code,
      name: input.name,
      description: input.description ?? null,
      permissions: {
        create: permissions.map((permission) => ({ permissionId: permission.id }))
      }
    }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "role.created",
    entityType: "role",
    entityId: role.code,
    after: input
  });
  return { id: role.code };
}

export async function updateRolePermissions(
  adminId: bigint,
  code: string,
  permissions: string[]
) {
  const role = await prisma.role.findUnique({ where: { code } });
  if (!role) throw errors.notFound("Role not found");
  const unknown = permissions.filter((permission) => !PERMISSIONS.includes(permission as never));
  if (unknown.length) throw errors.badRequest(`Unknown permissions: ${unknown.join(", ")}`);
  const rows = await prisma.permission.findMany({ where: { code: { in: permissions } } });
  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
    for (const permission of rows) {
      await tx.rolePermission.create({
        data: { roleId: role.id, permissionId: permission.id }
      });
    }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "role.permissions_updated",
    entityType: "role",
    entityId: role.code,
    after: { permissions }
  });
  return { status: "updated" };
}

export async function listCoupons() {
  return prisma.coupon.findMany({
    include: { _count: { select: { redemptions: true } } },
    orderBy: { createdAt: "desc" }
  });
}

export async function createCoupon(
  adminId: bigint,
  input: {
    code: string;
    description?: string | null;
    discountType: "fixed" | "percentage";
    discountValue: number;
    maxDiscountPaisa?: number | null;
    minimumOrderPaisa: number;
    usageLimitTotal?: number | null;
    usageLimitUser?: number | null;
    startsAt?: string | null;
    endsAt?: string | null;
    isActive: boolean;
  }
) {
  const existing = await prisma.coupon.findUnique({ where: { code: input.code } });
  if (existing) throw errors.conflict("A coupon with this code already exists");
  const coupon = await prisma.coupon.create({
    data: {
      code: input.code,
      description: input.description ?? null,
      discountType: input.discountType,
      discountValue: BigInt(input.discountValue),
      maxDiscountPaisa:
        input.maxDiscountPaisa !== undefined && input.maxDiscountPaisa !== null
          ? BigInt(input.maxDiscountPaisa)
          : null,
      minimumOrderPaisa: BigInt(input.minimumOrderPaisa),
      usageLimitTotal: input.usageLimitTotal ?? null,
      usageLimitUser: input.usageLimitUser ?? null,
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      isActive: input.isActive
    }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "coupon.created",
    entityType: "coupon",
    entityId: coupon.publicId,
    after: { code: coupon.code }
  });
  return { id: coupon.publicId };
}

export async function getCoupon(publicId: string) {
  const coupon = await prisma.coupon.findUnique({
    where: { publicId },
    include: { _count: { select: { redemptions: true } } }
  });
  if (!coupon) throw errors.notFound("Coupon not found");
  return coupon;
}

export async function updateCoupon(
  adminId: bigint,
  publicId: string,
  input: {
    code?: string;
    description?: string | null;
    discountType?: "fixed" | "percentage";
    discountValue?: number;
    maxDiscountPaisa?: number | null;
    minimumOrderPaisa?: number;
    usageLimitTotal?: number | null;
    usageLimitUser?: number | null;
    startsAt?: string | null;
    endsAt?: string | null;
    isActive?: boolean;
  }
) {
  const coupon = await prisma.coupon.findUnique({ where: { publicId } });
  if (!coupon) throw errors.notFound("Coupon not found");
  if (input.code !== undefined && input.code !== coupon.code) {
    const clash = await prisma.coupon.findUnique({ where: { code: input.code } });
    if (clash) throw errors.conflict("A coupon with this code already exists");
  }
  const updated = await prisma.coupon.update({
    where: { id: coupon.id },
    data: {
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.discountType !== undefined ? { discountType: input.discountType } : {}),
      ...(input.discountValue !== undefined ? { discountValue: BigInt(input.discountValue) } : {}),
      ...(input.maxDiscountPaisa !== undefined
        ? {
            maxDiscountPaisa:
              input.maxDiscountPaisa === null ? null : BigInt(input.maxDiscountPaisa)
          }
        : {}),
      ...(input.minimumOrderPaisa !== undefined
        ? { minimumOrderPaisa: BigInt(input.minimumOrderPaisa) }
        : {}),
      ...(input.usageLimitTotal !== undefined ? { usageLimitTotal: input.usageLimitTotal } : {}),
      ...(input.usageLimitUser !== undefined ? { usageLimitUser: input.usageLimitUser } : {}),
      ...(input.startsAt !== undefined
        ? { startsAt: input.startsAt ? new Date(input.startsAt) : null }
        : {}),
      ...(input.endsAt !== undefined
        ? { endsAt: input.endsAt ? new Date(input.endsAt) : null }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {})
    },
    include: { _count: { select: { redemptions: true } } }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "coupon.updated",
    entityType: "coupon",
    entityId: updated.publicId,
    after: { changed: Object.keys(input) }
  });
  return updated;
}

export async function deactivateCoupon(adminId: bigint, publicId: string) {
  const coupon = await prisma.coupon.findUnique({ where: { publicId } });
  if (!coupon) throw errors.notFound("Coupon not found");
  await prisma.coupon.update({ where: { id: coupon.id }, data: { isActive: false } });
  await recordAudit({
    actorUserId: adminId,
    action: "coupon.deactivated",
    entityType: "coupon",
    entityId: coupon.publicId
  });
  return { status: "inactive" };
}

export const MIN_AUDIT_RETENTION_DAYS = 30;

/**
 * Deletes audit rows older than the retention window and reports what went.
 * The floor is enforced here, not only in settings validation, so a bad
 * setting or a direct job call can never wipe recent governance evidence.
 */
export async function purgeExpiredAuditLogs(retentionDays: number, now = new Date()) {
  const days = Math.floor(retentionDays);
  if (!Number.isFinite(days) || days < MIN_AUDIT_RETENTION_DAYS) {
    throw errors.badRequest(
      `Audit retention must be at least ${MIN_AUDIT_RETENTION_DAYS} days`
    );
  }
  const cutoff = new Date(now.getTime() - days * 86_400_000);
  const deleted = await prisma.auditLog.deleteMany({
    where: { createdAt: { lt: cutoff } }
  });
  return {
    retentionDays: days,
    cutoff: cutoff.toISOString(),
    deleted: deleted.count
  };
}

export async function listAuditLogs() {
  return prisma.auditLog.findMany({
    include: { actor: { select: { displayName: true, phone: true } } },
    orderBy: { createdAt: "desc" },
    take: 200
  });
}
