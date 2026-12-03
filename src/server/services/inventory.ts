import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { withIdempotency } from "@/lib/idempotency";

export async function listInventory(filters: { q?: string; lowStock?: boolean } = {}) {
  const variants = await prisma.productVariant.findMany({
    where: {
      product: { status: { not: "archived" } },
      ...(filters.q
        ? {
            OR: [
              { sku: { contains: filters.q, mode: "insensitive" } },
              { product: { name: { contains: filters.q, mode: "insensitive" } } }
            ]
          }
        : {})
    },
    include: {
      product: true,
      size: true,
      color: true,
      material: true,
      inventory: true
    },
    orderBy: [{ product: { name: "asc" } }, { id: "asc" }],
    take: 500
  });

  return variants
    .map((variant) => {
      const onHand = variant.inventory?.onHandQty ?? 0;
      const reserved = variant.inventory?.reservedQty ?? 0;
      return {
        variantId: variant.publicId,
        sku: variant.sku,
        productName: variant.product.name,
        productSlug: variant.product.slug,
        isActive: variant.isActive,
        options: {
          size: variant.size?.label ?? null,
          color: variant.color?.name ?? null,
          material: variant.material?.name ?? null
        },
        onHand,
        reserved,
        available: Math.max(0, onHand - reserved),
        lowStock: onHand - reserved <= 3
      };
    })
    .filter((row) => !filters.lowStock || row.lowStock);
}

export async function adjustInventory(
  adminId: bigint,
  variantPublicId: string,
  input: { quantityDelta: number; reason: string; reference?: string | null },
  idempotencyKey: string
) {
  return withIdempotency({
    scope: `inventory:adjust:${variantPublicId}`,
    key: idempotencyKey,
    payload: input,
    run: async () => {
      const result = await prisma.$transaction(async (tx) => {
        const variant = await tx.productVariant.findUnique({
          where: { publicId: variantPublicId },
          include: { inventory: true, product: true }
        });
        if (!variant) throw errors.notFound("Variant not found");
        if (!variant.inventory) throw errors.conflict("Inventory row is missing for this variant");

        const locked = await tx.$queryRaw<{ on_hand_qty: number; reserved_qty: number }[]>`
          SELECT on_hand_qty, reserved_qty FROM inventory WHERE variant_id = ${variant.id} FOR UPDATE
        `;
        const current = locked[0];
        const next = current.on_hand_qty + input.quantityDelta;
        if (next < 0) throw errors.badRequest("Stock cannot become negative");
        if (next < current.reserved_qty) {
          throw errors.badRequest(
            `Stock cannot be lower than the ${current.reserved_qty} reserved units`
          );
        }
        await tx.inventory.update({
          where: { variantId: variant.id },
          data: { onHandQty: next }
        });
        await tx.stockMovement.create({
          data: {
            variantId: variant.id,
            movementType: input.quantityDelta > 0 ? "purchase_receipt" : "adjustment",
            quantityDelta: input.quantityDelta,
            referenceType: input.reference ? "external" : null,
            note: `${input.reason}${input.reference ? ` (${input.reference})` : ""}`,
            performedBy: adminId
          }
        });
        await tx.auditLog.create({
          data: {
            actorUserId: adminId,
            action: "inventory.adjusted",
            entityType: "variant",
            entityId: variant.publicId,
            beforeData: { onHand: current.on_hand_qty },
            afterData: { onHand: next, delta: input.quantityDelta, reason: input.reason }
          }
        });
        return {
          status: 200,
          body: {
            variantId: variant.publicId,
            sku: variant.sku,
            onHand: next,
            reserved: current.reserved_qty,
            available: next - current.reserved_qty
          }
        };
      });
      return result;
    }
  });
}

export async function getInventoryDetail(variantPublicId: string) {
  const variant = await prisma.productVariant.findUnique({
    where: { publicId: variantPublicId },
    include: {
      product: true,
      size: true,
      color: true,
      material: true,
      inventory: true,
      movements: {
        orderBy: { createdAt: "desc" },
        take: 100,
        include: { actor: { select: { displayName: true } } }
      },
      reservations: {
        where: { status: "active" },
        orderBy: { createdAt: "desc" },
        include: { order: { select: { orderNumber: true, status: true } } }
      }
    }
  });
  if (!variant) throw errors.notFound("Variant not found");
  return variant;
}

export async function listReservations() {
  return prisma.stockReservation.findMany({
    where: { status: "active" },
    include: {
      variant: { include: { product: true } },
      order: { select: { orderNumber: true, status: true, publicId: true } }
    },
    orderBy: { createdAt: "desc" },
    take: 200
  });
}
