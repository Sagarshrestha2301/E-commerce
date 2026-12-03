import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { recordAudit } from "@/lib/audit";

const shipmentInclude = {
  order: { include: { user: true, payments: true } },
  courier: true,
  events: { orderBy: { occurredAt: "asc" } },
  deliveryAttempts: { orderBy: { attemptedAt: "asc" } },
  settlement: true
} satisfies Prisma.ShipmentInclude;

export async function listCouriers() {
  return prisma.courier.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });
}

export async function createShipment(
  adminId: bigint,
  orderPublicId: string,
  input: {
    courierId: string;
    trackingNumber?: string | null;
    shippingFeePaisa: number;
    codAmountPaisa: number;
  }
) {
  const order = await prisma.order.findUnique({
    where: { publicId: orderPublicId },
    include: { payments: true, shipments: true }
  });
  if (!order) throw errors.notFound("Order not found");
  if (!["confirmed", "processing", "packed", "ready_for_dispatch"].includes(order.status)) {
    throw errors.conflict("This order is not ready for courier assignment");
  }
  const activeShipment = order.shipments.find((shipment) => shipment.status !== "cancelled");
  if (activeShipment) throw errors.conflict("An active shipment already exists for this order");
  const courier = await prisma.courier.findUnique({ where: { publicId: input.courierId } });
  if (!courier || !courier.isActive) throw errors.notFound("Courier not found");

  const isCod = order.payments[0]?.method === "cod";
  const shipment = await prisma.shipment.create({
    data: {
      orderId: order.id,
      courierId: courier.id,
      trackingNumber: input.trackingNumber ?? null,
      status: "not_booked",
      shippingFeePaisa: BigInt(input.shippingFeePaisa),
      codAmountPaisa: BigInt(isCod ? Number(order.grandTotalPaisa) : input.codAmountPaisa),
      events: {
        create: {
          eventCode: "shipment.created",
          description: `Courier assigned: ${courier.name}`,
          source: "staff",
          occurredAt: new Date()
        }
      }
    },
    include: shipmentInclude
  });
  await recordAudit({
    actorUserId: adminId,
    action: "shipment.created",
    entityType: "shipment",
    entityId: shipment.publicId,
    after: { courier: courier.name, order: order.orderNumber }
  });
  return shipment;
}

export async function bookShipment(
  adminId: bigint,
  shipmentPublicId: string,
  input: { trackingNumber?: string | null; shippingFeePaisa?: number }
) {
  const shipment = await prisma.shipment.findUnique({ where: { publicId: shipmentPublicId } });
  if (!shipment) throw errors.notFound("Shipment not found");
  if (shipment.handedOverAt) throw errors.conflict("Shipment is already handed over");
  if (!["not_booked", "booking_pending", "booked"].includes(shipment.status)) {
    throw errors.conflict("This shipment cannot be booked in its current state");
  }
  const updated = await prisma.shipment.update({
    where: { id: shipment.id },
    data: {
      status: "booked",
      bookedAt: shipment.bookedAt ?? new Date(),
      trackingNumber: input.trackingNumber ?? shipment.trackingNumber,
      ...(input.shippingFeePaisa !== undefined
        ? { shippingFeePaisa: BigInt(input.shippingFeePaisa) }
        : {})
    },
    include: shipmentInclude
  });
  await prisma.shipmentEvent.create({
    data: {
      shipmentId: shipment.id,
      eventCode: "shipment.booked",
      description: "Courier booking recorded",
      source: "staff",
      occurredAt: new Date()
    }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "shipment.booked",
    entityType: "shipment",
    entityId: shipment.publicId
  });
  return updated;
}

export async function handoverShipment(adminId: bigint, shipmentPublicId: string) {
  return prisma.$transaction(async (tx) => {
    const found = await tx.shipment.findUnique({ where: { publicId: shipmentPublicId } });
    if (!found) throw errors.notFound("Shipment not found");
    if (found.handedOverAt) {
      return { status: "shipped", duplicate: true };
    }
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${found.orderId} FOR UPDATE`;
    const order = await tx.order.findUnique({
      where: { id: found.orderId },
      include: { payments: true, reservations: { where: { status: "active" } } }
    });
    if (!order) throw errors.notFound("Order not found");
    if (order.status !== "ready_for_dispatch") {
      throw errors.conflict("Order must be marked ready for dispatch before handover");
    }
    const payment = order.payments[0];
    if (payment?.method !== "cod" && payment?.status !== "paid") {
      throw errors.conflict("Online payment has not been captured");
    }
    if (order.reservations.length === 0) {
      throw errors.conflict("No active stock reservation was found for this order");
    }

    for (const reservation of order.reservations) {
      const inventory = await tx.inventory.findUnique({ where: { variantId: reservation.variantId } });
      if (!inventory || inventory.onHandQty < reservation.quantity) {
        throw errors.conflict("On-hand stock is insufficient to dispatch this order");
      }
      await tx.inventory.update({
        where: { variantId: reservation.variantId },
        data: {
          onHandQty: { decrement: reservation.quantity },
          reservedQty: { decrement: reservation.quantity }
        }
      });
      await tx.stockReservation.update({
        where: { id: reservation.id },
        data: { status: "consumed", consumedAt: new Date() }
      });
      await tx.stockMovement.create({
        data: {
          variantId: reservation.variantId,
          movementType: "sale",
          quantityDelta: -reservation.quantity,
          referenceType: "shipment",
          referenceId: found.id,
          note: `Courier handover for ${order.orderNumber}`,
          performedBy: adminId
        }
      });
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: "shipped",
        courierHandoverAt: new Date(),
        reservationExpiresAt: null
      }
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: "shipped",
        reason: "Parcel handed to courier",
        changedBy: adminId,
        source: "staff"
      }
    });
    await tx.shipment.update({
      where: { id: found.id },
      data: { status: "picked_up", handedOverAt: new Date() }
    });
    await tx.shipmentEvent.create({
      data: {
        shipmentId: found.id,
        eventCode: "shipment.picked_up",
        description: "Parcel handed to courier",
        source: "staff",
        occurredAt: new Date()
      }
    });
    if (payment?.method === "cod") {
      const existing = await tx.codSettlement.findUnique({ where: { shipmentId: found.id } });
      if (!existing) {
        await tx.codSettlement.create({
          data: {
            shipmentId: found.id,
            courierId: found.courierId,
            expectedAmountPaisa: order.grandTotalPaisa,
            status: "pending"
          }
        });
      }
    }
    await tx.notification.create({
      data: {
        userId: order.userId,
        type: "order.shipped",
        title: `Order ${order.orderNumber} shipped`,
        body: "Your parcel has been handed to the courier.",
        data: { orderId: order.publicId }
      }
    });
    await tx.auditLog.create({
      data: {
        actorUserId: adminId,
        action: "shipment.handover",
        entityType: "order",
        entityId: order.publicId,
        afterData: { status: "shipped", shipmentId: found.publicId }
      }
    });
    return { status: "shipped", duplicate: false };
  });
}

export async function recordShipmentEvent(
  adminId: bigint,
  shipmentPublicId: string,
  input: {
    eventCode: string;
    description?: string | null;
    locationText?: string | null;
    occurredAt?: string;
  }
) {
  const shipment = await prisma.shipment.findUnique({ where: { publicId: shipmentPublicId } });
  if (!shipment) throw errors.notFound("Shipment not found");
  const event = await prisma.shipmentEvent.create({
    data: {
      shipmentId: shipment.id,
      eventCode: input.eventCode,
      description: input.description ?? null,
      locationText: input.locationText ?? null,
      source: "staff",
      occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date()
    }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "shipment.event_recorded",
    entityType: "shipment",
    entityId: shipment.publicId,
    after: { eventCode: input.eventCode }
  });
  return event;
}

export async function recordDeliveryAttempt(
  adminId: bigint,
  shipmentPublicId: string,
  input: { outcome: "delivered" | "failed" | "rescheduled"; failureReason?: string | null }
) {
  return prisma.$transaction(async (tx) => {
    const shipment = await tx.shipment.findUnique({
      where: { publicId: shipmentPublicId },
      include: { deliveryAttempts: true, order: { include: { payments: true } } }
    });
    if (!shipment) throw errors.notFound("Shipment not found");
    if (shipment.status === "delivered" && input.outcome === "delivered") {
      return { status: "delivered", duplicate: true };
    }
    if (["cancelled", "returned_to_merchant"].includes(shipment.status)) {
      throw errors.conflict("This shipment is closed");
    }
    const attemptNumber = shipment.deliveryAttempts.length + 1;
    await tx.deliveryAttempt.create({
      data: {
        shipmentId: shipment.id,
        attemptNumber,
        outcome: input.outcome,
        failureReason: input.failureReason ?? null,
        attemptedAt: new Date(),
        recordedBy: adminId
      }
    });
    await tx.shipmentEvent.create({
      data: {
        shipmentId: shipment.id,
        eventCode: `delivery.${input.outcome}`,
        description:
          input.outcome === "failed"
            ? input.failureReason ?? "Delivery attempt failed"
            : `Delivery attempt ${attemptNumber}: ${input.outcome}`,
        source: "staff",
        occurredAt: new Date()
      }
    });

    if (input.outcome === "delivered") {
      await tx.shipment.update({
        where: { id: shipment.id },
        data: { status: "delivered", deliveredAt: new Date() }
      });
      await tx.order.update({
        where: { id: shipment.orderId },
        data: { status: "delivered", deliveredAt: new Date() }
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: shipment.orderId,
          fromStatus: shipment.order.status,
          toStatus: "delivered",
          reason: "Courier confirmed delivery",
          changedBy: adminId,
          source: "staff"
        }
      });
      const payment = shipment.order.payments[0];
      if (payment?.method === "cod" && payment.status !== "paid") {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "paid", paidAt: new Date() }
        });
      }
      await tx.notification.create({
        data: {
          userId: shipment.order.userId,
          type: "order.delivered",
          title: `Order ${shipment.order.orderNumber} delivered`,
          body: "Your order has been delivered. We hope you love it.",
          data: { orderId: shipment.order.publicId }
        }
      });
    } else if (input.outcome === "failed") {
      await tx.shipment.update({ where: { id: shipment.id }, data: { status: "delivery_failed" } });
      await tx.order.update({
        where: { id: shipment.orderId },
        data: { status: "delivery_failed" }
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: shipment.orderId,
          fromStatus: shipment.order.status,
          toStatus: "delivery_failed",
          reason: input.failureReason ?? "Delivery attempt failed",
          changedBy: adminId,
          source: "staff"
        }
      });
      await tx.notification.create({
        data: {
          userId: shipment.order.userId,
          type: "order.delivery_failed",
          title: `Delivery attempt for ${shipment.order.orderNumber}`,
          body: "We could not deliver your parcel. Our team will contact you to arrange another attempt.",
          data: { orderId: shipment.order.publicId }
        }
      });
    }
    await tx.auditLog.create({
      data: {
        actorUserId: adminId,
        action: "delivery.attempt_recorded",
        entityType: "shipment",
        entityId: shipment.publicId,
        afterData: { outcome: input.outcome }
      }
    });
    return { status: input.outcome, attemptNumber };
  });
}

export async function getShipmentDetail(shipmentPublicId: string) {
  const shipment = await prisma.shipment.findUnique({
    where: { publicId: shipmentPublicId },
    include: shipmentInclude
  });
  if (!shipment) throw errors.notFound("Shipment not found");
  return shipment;
}

export async function listShipments() {
  return prisma.shipment.findMany({
    include: {
      order: { include: { user: true } },
      courier: true,
      settlement: true,
      deliveryAttempts: true
    },
    orderBy: { createdAt: "desc" },
    take: 200
  });
}

export async function listCodSettlements() {
  return prisma.codSettlement.findMany({
    include: {
      shipment: { include: { order: true } },
      courier: true
    },
    orderBy: { createdAt: "desc" },
    take: 200
  });
}

export async function reconcileCodSettlement(
  adminId: bigint,
  publicId: string,
  input: { receivedAmountPaisa: number; courierReference: string; note?: string }
) {
  const settlement = await prisma.codSettlement.findUnique({ where: { publicId } });
  if (!settlement) throw errors.notFound("COD settlement not found");
  if (settlement.status === "reconciled") return { status: "reconciled", duplicate: true };
  const updated = await prisma.codSettlement.update({
    where: { id: settlement.id },
    data: {
      receivedAmountPaisa: BigInt(input.receivedAmountPaisa),
      courierReference: input.courierReference,
      status: "reconciled",
      receivedAt: new Date(),
      reconciledBy: adminId,
      reconciledAt: new Date(),
      note: input.note ?? null
    }
  });
  await recordAudit({
    actorUserId: adminId,
    action: "cod_settlement.reconciled",
    entityType: "cod_settlement",
    entityId: settlement.publicId,
    after: {
      expected: Number(settlement.expectedAmountPaisa),
      received: input.receivedAmountPaisa
    }
  });
  return { status: updated.status };
}
