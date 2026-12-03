import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { getSetting } from "@/lib/settings";
import { orderNumber } from "@/lib/ids";
import { recordAudit } from "@/lib/audit";

const returnInclude = {
  order: { include: { user: true, payments: true } },
  items: {
    include: {
      orderItem: true
    }
  },
  refunds: true
};

type ReturnWithRelations = Awaited<ReturnType<typeof findReturn>>;

async function findReturn(publicId: string) {
  return prisma.returnRequest.findUnique({
    where: { publicId },
    include: returnInclude
  });
}

function returnDto(request: NonNullable<ReturnWithRelations>) {
  return {
    id: request.publicId,
    orderId: request.order.publicId,
    orderNumber: request.order.orderNumber,
    type: request.requestType,
    status: request.status,
    customerReason: request.customerReason,
    adminNote: request.adminNote,
    requestedAt: request.requestedAt.toISOString(),
    reviewedAt: request.reviewedAt?.toISOString() ?? null,
    receivedAt: request.receivedAt?.toISOString() ?? null,
    completedAt: request.completedAt?.toISOString() ?? null,
    items: request.items.map((item) => ({
      id: Number(item.id),
      orderItemId: item.orderItemId.toString(),
      productName: item.orderItem.productName,
      sku: item.orderItem.sku,
      quantity: item.quantity,
      resolution: item.requestedResolution,
      replacementVariantId: item.replacementVariantId?.toString() ?? null,
      inspectionResult: item.inspectionResult,
      restockQuantity: item.restockQuantity
    })),
    refunds: request.refunds.map((refund) => ({
      id: refund.publicId,
      amountPaisa: Number(refund.amountPaisa),
      status: refund.status
    }))
  };
}

export async function getReturnEligibility(userId: bigint, orderPublicId: string) {
  const order = await prisma.order.findFirst({
    where: { publicId: orderPublicId, userId },
    include: {
      items: {
        include: {
          variant: {
            include: {
              product: {
                include: {
                  variants: {
                    where: { isActive: true },
                    include: { size: true, color: true, material: true, inventory: true }
                  }
                }
              }
            }
          }
        }
      },
      returns: { include: { items: true } }
    }
  });
  if (!order) throw errors.notFound("Order not found");
  if (!order.deliveredAt) throw errors.badRequest("Returns are available after delivery");
  const exchangeDays = await getSetting<number>("orders.exchangeWindowDays", 3);
  const exchangeWindowOpen =
    Date.now() - order.deliveredAt.getTime() <= exchangeDays * 86_400_000;

  const openRequests = order.returns.filter(
    (request) => !["rejected", "cancelled"].includes(request.status)
  );
  const claimed = new Map<number, number>();
  for (const request of openRequests) {
    for (const item of request.items) {
      claimed.set(Number(item.orderItemId), (claimed.get(Number(item.orderItemId)) ?? 0) + item.quantity);
    }
  }
  return {
    orderNumber: order.orderNumber,
    deliveredAt: order.deliveredAt.toISOString(),
    exchangeWindowOpen,
    exchangeWindowDays: exchangeDays,
    items: order.items.map((item) => ({
      orderItemId: item.id.toString(),
      productName: item.productName,
      sku: item.sku,
      size: item.size,
      color: item.color,
      quantity: item.quantity,
      eligibleQuantity: Math.max(0, item.quantity - (claimed.get(Number(item.id)) ?? 0)),
      replacementVariants:
        item.variant?.product.variants
          .filter((variant) => variant.publicId !== item.variant?.publicId)
          .map((variant) => ({
            id: variant.publicId,
            label: [variant.size?.label, variant.color?.name]
              .filter(Boolean)
              .join(" / "),
            available:
              variant.inventory !== null &&
              variant.inventory.onHandQty - variant.inventory.reservedQty > 0
          })) ?? []
    }))
  };
}

export async function createReturnRequest(
  userId: bigint,
  orderPublicId: string,
  input: {
    type: "return" | "size_exchange";
    reason: string;
    items: Array<{ orderItemId: string; quantity: number; requestedVariantId?: string | null }>;
  }
) {
  const order = await prisma.order.findFirst({
    where: { publicId: orderPublicId, userId },
    include: {
      items: true,
      payments: true,
      returns: { include: { items: true } }
    }
  });
  if (!order) throw errors.notFound("Order not found");
  if (!order.deliveredAt || !["delivered", "completed"].includes(order.status)) {
    throw errors.conflict("Returns can only be requested for delivered orders");
  }

  if (input.type === "size_exchange") {
    const days = await getSetting<number>("orders.exchangeWindowDays", 3);
    if (Date.now() - order.deliveredAt.getTime() > days * 86_400_000) {
      throw errors.conflict(
        `The voluntary ${days}-day size exchange window has closed. Statutory remedies remain available.`
      );
    }
  }

  const claimed = new Map<number, number>();
  for (const request of order.returns) {
    if (["rejected", "cancelled"].includes(request.status)) continue;
    for (const item of request.items) {
      claimed.set(Number(item.orderItemId), (claimed.get(Number(item.orderItemId)) ?? 0) + item.quantity);
    }
  }

  const rows: Array<{
    orderItemId: bigint;
    quantity: number;
    requestedResolution: string;
    replacementVariantId: bigint | null;
  }> = [];

  for (const requested of input.items) {
    const orderItem = order.items.find((item) => item.id.toString() === requested.orderItemId);
    if (!orderItem) throw errors.badRequest("An item does not belong to this order");
    const remaining =
      orderItem.quantity - (claimed.get(Number(orderItem.id)) ?? 0);
    if (requested.quantity < 1 || requested.quantity > remaining) {
      throw errors.badRequest(`Invalid quantity for ${orderItem.productName}`);
    }
    if (input.type === "size_exchange") {
      if (!requested.requestedVariantId) {
        throw errors.badRequest("Choose a replacement size for each exchange item");
      }
      const replacement = await prisma.productVariant.findUnique({
        where: { publicId: requested.requestedVariantId },
        include: { inventory: true, product: true }
      });
      if (!replacement || !replacement.isActive || replacement.product.status !== "active") {
        throw errors.badRequest("The requested replacement size is unavailable");
      }
      const available = replacement.inventory
        ? replacement.inventory.onHandQty - replacement.inventory.reservedQty
        : 0;
      if (available < requested.quantity) {
        throw errors.conflict("The requested replacement size is out of stock");
      }
      rows.push({
        orderItemId: orderItem.id,
        quantity: requested.quantity,
        requestedResolution: "exchange",
        replacementVariantId: replacement.id
      });
    } else {
      rows.push({
        orderItemId: orderItem.id,
        quantity: requested.quantity,
        requestedResolution: "refund",
        replacementVariantId: null
      });
    }
  }

  const request = await prisma.returnRequest.create({
    data: {
      orderId: order.id,
      userId,
      requestType: input.type,
      status: "requested",
      customerReason: input.reason,
      items: { create: rows }
    },
    include: returnInclude
  });
  await prisma.notification.create({
    data: {
      userId,
      type: "return.requested",
      title: `${input.type === "size_exchange" ? "Exchange" : "Return"} request received`,
      body: `We received your request for order ${order.orderNumber}.`,
      data: { returnId: request.publicId }
    }
  });
  return returnDto(request as NonNullable<ReturnWithRelations>);
}

export async function listOwnReturns(userId: bigint) {
  const rows = await prisma.returnRequest.findMany({
    where: { userId },
    include: returnInclude,
    orderBy: { requestedAt: "desc" }
  });
  return rows.map((row) => returnDto(row as NonNullable<ReturnWithRelations>));
}

export async function getOwnReturn(userId: bigint, publicId: string) {
  const request = await prisma.returnRequest.findFirst({
    where: { publicId, userId },
    include: returnInclude
  });
  if (!request) throw errors.notFound("Return request not found");
  return returnDto(request as NonNullable<ReturnWithRelations>);
}

export async function cancelOwnReturn(userId: bigint, publicId: string) {
  const request = await prisma.returnRequest.findFirst({ where: { publicId, userId } });
  if (!request) throw errors.notFound("Return request not found");
  if (!["requested", "under_review"].includes(request.status)) {
    throw errors.conflict("This request can no longer be cancelled");
  }
  await prisma.returnRequest.update({
    where: { id: request.id },
    data: { status: "cancelled" }
  });
  return { status: "cancelled" };
}

export async function listReturnsForAdmin() {
  const rows = await prisma.returnRequest.findMany({
    include: returnInclude,
    orderBy: { requestedAt: "desc" },
    take: 200
  });
  return rows.map((row) => returnDto(row as NonNullable<ReturnWithRelations>));
}

export async function getReturnForAdmin(publicId: string) {
  const request = await findReturn(publicId);
  if (!request) throw errors.notFound("Return request not found");
  return request;
}

export async function reviewReturn(
  adminId: bigint,
  publicId: string,
  decision: "approve" | "reject",
  adminNote?: string
) {
  const request = await getReturnForAdmin(publicId);
  if (!["requested", "under_review"].includes(request.status)) {
    throw errors.conflict("This request has already been reviewed");
  }
  const status = decision === "approve" ? "approved" : "rejected";
  await prisma.returnRequest.update({
    where: { id: request.id },
    data: {
      status,
      adminNote: adminNote ?? null,
      reviewedAt: new Date(),
      ...(decision === "approve" ? {} : { completedAt: new Date() })
    }
  });
  await prisma.notification.create({
    data: {
      userId: request.userId,
      type: `return.${status}`,
      title: `Return request ${status}`,
      body:
        decision === "approve"
          ? "Your request was approved. Please send the item back using the instructions from our team."
          : adminNote ?? "Your return request was rejected.",
      data: { returnId: request.publicId }
    }
  });
  await recordAudit({
    actorUserId: adminId,
    action: `return.${decision}`,
    entityType: "return_request",
    entityId: request.publicId,
    after: { status }
  });
  return { status };
}

export async function receiveReturn(adminId: bigint, publicId: string) {
  const request = await getReturnForAdmin(publicId);
  if (!["approved", "awaiting_item"].includes(request.status)) {
    throw errors.conflict("Only approved requests can be received");
  }
  await prisma.returnRequest.update({
    where: { id: request.id },
    data: { status: "received", receivedAt: new Date() }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "return.received",
    entityType: "return_request",
    entityId: request.publicId
  });
  return { status: "received" };
}

export async function inspectReturn(
  adminId: bigint,
  publicId: string,
  input: {
    items: Array<{
      returnItemId: number;
      inspectionResult: "resellable" | "damaged" | "defective" | "unknown";
      restockQuantity: number;
      adminNote?: string | null;
    }>;
  }
) {
  const request = await getReturnForAdmin(publicId);
  if (!["received", "inspected"].includes(request.status)) {
    throw errors.conflict("Items must be received before inspection");
  }
  return prisma.$transaction(async (tx) => {
    for (const inspection of input.items) {
      const item = request.items.find((row) => Number(row.id) === inspection.returnItemId);
      if (!item) throw errors.badRequest("Inspection item does not belong to this request");
      if (inspection.restockQuantity > item.quantity) {
        throw errors.badRequest("Restock quantity cannot exceed the returned quantity");
      }
      const already = item.restockQuantity;
      const delta = inspection.restockQuantity - already;
      await tx.returnItem.update({
        where: { id: item.id },
        data: {
          inspectionResult: inspection.inspectionResult,
          restockQuantity: inspection.restockQuantity,
          adminNote: inspection.adminNote ?? null
        }
      });
      if (delta > 0 && item.orderItem.variantId) {
        await tx.inventory.update({
          where: { variantId: item.orderItem.variantId },
          data: { onHandQty: { increment: delta } }
        });
        await tx.stockMovement.create({
          data: {
            variantId: item.orderItem.variantId,
            movementType: "customer_return",
            quantityDelta: delta,
            referenceType: "return_request",
            referenceId: request.id,
            note: `Return inspection: ${inspection.inspectionResult}`,
            performedBy: adminId
          }
        });
      } else if (delta < 0 && item.orderItem.variantId) {
        await tx.inventory.update({
          where: { variantId: item.orderItem.variantId },
          data: { onHandQty: { decrement: Math.abs(delta) } }
        });
      }
    }

    const allExchange = request.items.every((item) => item.requestedResolution === "exchange");
    const nextStatus = allExchange ? "exchange_processing" : "refund_processing";
    await tx.returnRequest.update({
      where: { id: request.id },
      data: { status: "inspected" }
    });
    await tx.returnRequest.update({
      where: { id: request.id },
      data: { status: nextStatus }
    });
    await tx.auditLog.create({
      data: {
        actorUserId: adminId,
        action: "return.inspected",
        entityType: "return_request",
        entityId: request.publicId,
        afterData: { status: nextStatus }
      }
    });
    return { status: nextStatus };
  });
}

export async function createExchange(adminId: bigint, publicId: string) {
  const request = await getReturnForAdmin(publicId);
  if (request.status !== "exchange_processing") {
    throw errors.conflict("This request is not ready for exchange fulfillment");
  }
  return prisma.$transaction(async (tx) => {
    const newOrder = await tx.order.create({
      data: {
        orderNumber: orderNumber(),
        userId: request.userId,
        status: "confirmed",
        currency: "NPR",
        subtotalPaisa: 0n,
        discountPaisa: 0n,
        deliveryFeePaisa: 0n,
        taxPaisa: 0n,
        grandTotalPaisa: 0n,
        customerNote: `Replacement for return ${request.publicId}`,
        confirmedAt: new Date()
      }
    });

    for (const item of request.items) {
      if (!item.replacementVariantId) continue;
      const replacement = await tx.productVariant.findUnique({
        where: { id: item.replacementVariantId },
        include: {
          product: true,
          size: true,
          color: true,
          material: true,
          inventory: true
        }
      });
      if (!replacement) throw errors.badRequest("Replacement variant no longer exists");
      const updated = await tx.$executeRaw`
        UPDATE inventory
           SET reserved_qty = reserved_qty + ${item.quantity}, updated_at = now()
         WHERE variant_id = ${replacement.id}
           AND on_hand_qty - reserved_qty >= ${item.quantity}
      `;
      if (updated === 0) throw errors.conflict("Replacement stock is no longer available");
      await tx.stockReservation.create({
        data: {
          orderId: newOrder.id,
          variantId: replacement.id,
          quantity: item.quantity,
          status: "active"
        }
      });
      await tx.orderItem.create({
        data: {
          orderId: newOrder.id,
          productId: replacement.productId,
          variantId: replacement.id,
          productName: replacement.product.name,
          sku: replacement.sku,
          size: replacement.size?.label ?? null,
          color: replacement.color?.name ?? null,
          material: replacement.material?.name ?? null,
          quantity: item.quantity,
          unitPricePaisa: 0n,
          discountPaisa: 0n,
          taxPaisa: 0n,
          lineTotalPaisa: 0n
        }
      });
    }

    await tx.orderStatusHistory.create({
      data: {
        orderId: newOrder.id,
        toStatus: "confirmed",
        reason: `Exchange replacement for ${request.order.orderNumber}`,
        changedBy: adminId,
        source: "staff"
      }
    });
    await tx.returnRequest.update({
      where: { id: request.id },
      data: { status: "completed", completedAt: new Date() }
    });
    await tx.notification.create({
      data: {
        userId: request.userId,
        type: "return.exchange_created",
        title: "Exchange replacement created",
        body: `Replacement order ${newOrder.orderNumber} has been created.`,
        data: { orderId: newOrder.publicId }
      }
    });
    await tx.auditLog.create({
      data: {
        actorUserId: adminId,
        action: "return.exchange_created",
        entityType: "return_request",
        entityId: request.publicId,
        afterData: { replacementOrder: newOrder.orderNumber }
      }
    });
    return { orderId: newOrder.publicId, orderNumber: newOrder.orderNumber, status: "completed" };
  });
}
