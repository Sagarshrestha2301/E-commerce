import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { formatPaisa } from "@/lib/money";
import { CUSTOMER_STATUS, canTransition } from "@/lib/order-status";

const orderInclude = {
  items: { orderBy: { id: "asc" } },
  address: true,
  payments: { orderBy: { createdAt: "desc" }, include: { refunds: true } },
  history: { orderBy: { createdAt: "asc" } },
  shipments: {
    include: {
      courier: true,
      events: { orderBy: { occurredAt: "asc" } },
      deliveryAttempts: { orderBy: { attemptedAt: "asc" } }
    }
  },
  returns: { include: { items: true } },
  user: true
} satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export function customerStatus(order: OrderWithRelations): string {
  if (order.status === "pending" && order.payments[0]?.method === "cod") {
    return "Awaiting confirmation";
  }
  return CUSTOMER_STATUS[order.status] ?? "Pending";
}

export function canCustomerCancel(order: OrderWithRelations): boolean {
  return (
    order.courierHandoverAt === null &&
    ["pending", "confirmed", "processing", "packed", "ready_for_dispatch"].includes(order.status)
  );
}

export function orderDto(order: OrderWithRelations, options: { admin?: boolean } = {}) {
  const payment = order.payments[0] ?? null;
  const shipment = order.shipments[0] ?? null;
  return {
    id: order.publicId,
    orderNumber: order.orderNumber,
    status: order.status,
    customerStatus: customerStatus(order),
    placedAt: order.placedAt.toISOString(),
    totals: {
      subtotalPaisa: Number(order.subtotalPaisa),
      subtotal: formatPaisa(order.subtotalPaisa),
      discountPaisa: Number(order.discountPaisa),
      discount: formatPaisa(order.discountPaisa),
      deliveryFeePaisa: Number(order.deliveryFeePaisa),
      deliveryFee: formatPaisa(order.deliveryFeePaisa),
      taxPaisa: Number(order.taxPaisa),
      taxIncluded: true,
      grandTotalPaisa: Number(order.grandTotalPaisa),
      grandTotal: formatPaisa(order.grandTotalPaisa),
      currency: order.currency
    },
    items: order.items.map((item) => ({
      id: item.publicId,
      publicId: item.publicId,
      productName: item.productName,
      sku: item.sku,
      size: item.size,
      color: item.color,
      material: item.material,
      quantity: item.quantity,
      unitPricePaisa: Number(item.unitPricePaisa),
      unitPrice: formatPaisa(item.unitPricePaisa),
      lineTotalPaisa: Number(item.lineTotalPaisa),
      lineTotal: formatPaisa(item.lineTotalPaisa)
    })),
    address: order.address
      ? {
          recipientName: order.address.recipientName,
          phone: order.address.phone,
          province: order.address.province,
          district: order.address.district,
          municipality: order.address.municipality,
          wardNumber: order.address.wardNumber,
          streetAddress: order.address.streetAddress,
          landmark: order.address.landmark,
          deliveryNotes: order.address.deliveryNotes
        }
      : null,
    payment: payment
      ? {
          id: payment.publicId,
          method: payment.method,
          status: payment.status,
          amountPaisa: Number(payment.amountPaisa),
          amount: formatPaisa(payment.amountPaisa),
          paidAt: payment.paidAt?.toISOString() ?? null,
          refundedPaisa: payment.refunds
            .filter((refund) => refund.status === "completed")
            .reduce((sum, refund) => sum + Number(refund.amountPaisa), 0)
        }
      : null,
    shipment: shipment
      ? {
          id: shipment.publicId,
          courier: shipment.courier.name,
          status: shipment.status,
          trackingNumber: shipment.trackingNumber,
          events: shipment.events.map((event) => ({
            code: event.eventCode,
            description: event.description,
            location: event.locationText,
            occurredAt: event.occurredAt.toISOString()
          }))
        }
      : null,
    history: order.history.map((entry) => ({
      from: entry.fromStatus,
      to: entry.toStatus,
      reason: entry.reason,
      source: entry.source,
      at: entry.createdAt.toISOString()
    })),
    returns: order.returns.map((request) => ({
      id: request.publicId,
      type: request.requestType,
      status: request.status,
      requestedAt: request.requestedAt.toISOString()
    })),
    canCancel: canCustomerCancel(order),
    canReturn: order.status === "delivered" || order.status === "completed",
    ...(options.admin
      ? {
          customer: {
            id: order.user.publicId,
            phone: order.user.phone,
            displayName: order.user.displayName
          },
          internal: {
            reservationExpiresAt: order.reservationExpiresAt?.toISOString() ?? null,
            courierHandoverAt: order.courierHandoverAt?.toISOString() ?? null
          }
        }
      : {})
  };
}

export async function findOrderForCustomer(userId: bigint, publicId: string) {
  const order = await prisma.order.findFirst({
    where: { publicId, userId },
    include: orderInclude
  });
  if (!order) throw errors.notFound("Order not found");
  return order;
}

export async function listOrdersForCustomer(userId: bigint, page: number, limit: number) {
  const [total, rows] = await Promise.all([
    prisma.order.count({ where: { userId } }),
    prisma.order.findMany({
      where: { userId },
      include: orderInclude,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit
    })
  ]);
  return { total, orders: rows.map((order) => orderDto(order)) };
}

export async function findOrderForAdmin(publicId: string) {
  const order = await prisma.order.findUnique({ where: { publicId }, include: orderInclude });
  if (!order) throw errors.notFound("Order not found");
  return order;
}

export async function listOrdersForAdmin(
  filters: { status?: string; paymentStatus?: string; q?: string },
  page: number,
  limit: number
) {
  const where: Prisma.OrderWhereInput = {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.paymentStatus
      ? { payments: { some: { status: filters.paymentStatus } } }
      : {}),
    ...(filters.q
      ? {
          OR: [
            { orderNumber: { contains: filters.q, mode: "insensitive" } },
            { user: { phone: { contains: filters.q } } },
            { user: { displayName: { contains: filters.q, mode: "insensitive" } } }
          ]
        }
      : {})
  };
  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      include: orderInclude,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit
    })
  ]);
  return { total, orders: rows.map((order) => orderDto(order, { admin: true })) };
}

async function releaseReservations(
  tx: Prisma.TransactionClient,
  orderId: bigint,
  status: "released" | "expired",
  reason: string
) {
  const reservations = await tx.stockReservation.findMany({
    where: { orderId, status: "active" }
  });
  for (const reservation of reservations) {
    const changed = await tx.stockReservation.updateMany({
      where: { id: reservation.id, status: "active" },
      data: {
        status,
        releasedAt: new Date(),
        releaseReason: reason
      }
    });
    if (changed.count === 0) continue;
    await tx.$executeRaw`
      UPDATE inventory
         SET reserved_qty = GREATEST(reserved_qty - ${reservation.quantity}, 0), updated_at = now()
       WHERE variant_id = ${reservation.variantId}
    `;
  }
}

async function finishCancellation(
  tx: Prisma.TransactionClient,
  order: { id: bigint; publicId: string; orderNumber: string; status: string; userId: bigint },
  reason: string,
  actorId: bigint | null,
  source: "customer" | "staff" | "system",
  reservationStatus: "released" | "expired" = "released"
) {
  await releaseReservations(tx, order.id, reservationStatus, reason);
  const updated = await tx.order.update({
    where: { id: order.id },
    data: {
      status: "cancelled",
      cancellationReason: reason,
      cancelledAt: new Date(),
      reservationExpiresAt: null
    }
  });
  await tx.orderStatusHistory.create({
    data: {
      orderId: order.id,
      fromStatus: order.status,
      toStatus: "cancelled",
      reason,
      changedBy: actorId,
      source
    }
  });
  await tx.notification.create({
    data: {
      userId: order.userId,
      type: "order.cancelled",
      title: `Order ${order.orderNumber} cancelled`,
      body: reason,
      data: { orderId: order.publicId }
    }
  });

  const payment = await tx.payment.findFirst({
    where: { orderId: order.id },
    orderBy: { createdAt: "desc" }
  });
  if (payment && payment.status === "paid") {
    const existing = await tx.refund.findFirst({
      where: { paymentId: payment.id, status: { in: ["pending", "processing", "completed"] } }
    });
    if (!existing) {
      await tx.refund.create({
        data: {
          paymentId: payment.id,
          amountPaisa: payment.amountPaisa,
          currency: payment.currency,
          method: payment.method === "cod" ? "bank_transfer" : "original_payment",
          status: "pending",
          reason: `Order cancelled: ${reason}`
        }
      });
    }
  }
  return updated;
}

export async function cancelOrderAsCustomer(userId: bigint, publicId: string, reason: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM orders WHERE public_id = ${publicId}::uuid FOR UPDATE`;
    const order = await tx.order.findFirst({ where: { publicId, userId } });
    if (!order) throw errors.notFound("Order not found");
    if (order.courierHandoverAt) {
      throw errors.conflict("Orders cannot be cancelled after courier handover");
    }
    if (!["pending", "confirmed", "processing", "packed", "ready_for_dispatch"].includes(order.status)) {
      throw errors.conflict("This order can no longer be cancelled");
    }
    await finishCancellation(tx, order, reason, userId, "customer");
    return { status: "cancelled", refundRequired: true };
  });
}

export async function cancelOrderAsStaff(adminId: bigint, publicId: string, reason: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM orders WHERE public_id = ${publicId}::uuid FOR UPDATE`;
    const order = await tx.order.findUnique({ where: { publicId } });
    if (!order) throw errors.notFound("Order not found");
    if (order.courierHandoverAt) {
      throw errors.conflict("Orders cannot be cancelled after courier handover");
    }
    if (["cancelled", "delivered", "completed", "returned"].includes(order.status)) {
      throw errors.conflict("This order can no longer be cancelled");
    }
    await finishCancellation(tx, order, reason, adminId, "staff");
    return { status: "cancelled" };
  });
}

export async function confirmCodOrder(userId: bigint, publicId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM orders WHERE public_id = ${publicId}::uuid FOR UPDATE`;
    const order = await tx.order.findFirst({
      where: { publicId, userId },
      include: { payments: true }
    });
    if (!order) throw errors.notFound("Order not found");
    if (order.payments[0]?.method !== "cod") throw errors.badRequest("This is not a COD order");
    if (order.status !== "pending") {
      throw errors.conflict("This order is not awaiting COD confirmation");
    }
    if (order.reservationExpiresAt && order.reservationExpiresAt < new Date()) {
      throw errors.conflict("This COD order has expired. Please place a new order.");
    }
    await tx.order.update({
      where: { id: order.id },
      data: { status: "confirmed", confirmedAt: new Date(), reservationExpiresAt: null }
    });
    await tx.stockReservation.updateMany({
      where: { orderId: order.id, status: "active" },
      data: { expiresAt: null }
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: "pending",
        toStatus: "confirmed",
        reason: "Customer confirmed Cash on Delivery",
        changedBy: userId,
        source: "customer"
      }
    });
    await tx.notification.create({
      data: {
        userId,
        type: "order.confirmed",
        title: `Order ${order.orderNumber} confirmed`,
        body: "Thank you. We are preparing your Cash on Delivery order.",
        data: { orderId: order.publicId }
      }
    });
    return { status: "confirmed" };
  });
}

async function transition(
  orderId: bigint,
  toStatus: string,
  actorId: bigint,
  source: "staff" | "system",
  reason: string
) {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: bigint }[]>`
      SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE
    `;
    if (locked.length === 0) throw errors.notFound("Order not found");
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw errors.notFound("Order not found");
    if (!canTransition(order.status, toStatus)) {
      throw errors.conflict(`Cannot move order from ${order.status} to ${toStatus}`);
    }
    const data: Prisma.OrderUpdateInput = { status: toStatus };
    if (toStatus === "confirmed") data.confirmedAt = new Date();
    if (toStatus === "delivered") data.deliveredAt = new Date();
    await tx.order.update({ where: { id: order.id }, data });
    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus,
        reason,
        changedBy: actorId,
        source
      }
    });
    await tx.notification.create({
      data: {
        userId: order.userId,
        type: `order.${toStatus}`,
        title: `Order ${order.orderNumber} updated`,
        body: `Your order is now ${CUSTOMER_STATUS[toStatus] ?? toStatus}.`,
        data: { orderId: order.publicId }
      }
    });
    return { status: toStatus };
  });
}

/**
 * Staff who can act on orders get their own unread copy, so the dashboard can
 * show what arrived since each person last looked without a shared read flag.
 */
export async function notifyStaffOfNewOrder(
  tx: Prisma.TransactionClient,
  order: {
    publicId: string;
    orderNumber: string;
    grandTotalPaisa: number;
    paymentMethod: string;
  }
) {
  const staff = await tx.$queryRaw<{ id: bigint }[]>`
    SELECT DISTINCT u.id
      FROM users u
      JOIN user_roles ur ON ur.user_id = u.id
      JOIN role_permissions rp ON rp.role_id = ur.role_id
      JOIN permissions p ON p.id = rp.permission_id
     WHERE p.code = 'orders.read' AND u.is_active = true
  `;
  if (staff.length === 0) return;
  await tx.notification.createMany({
    data: staff.map((member) => ({
      userId: member.id,
      type: "order.new",
      title: `New order ${order.orderNumber}`,
      body: `${order.paymentMethod === "cod" ? "Cash on delivery" : "Online payment"} · ${formatPaisa(
        order.grandTotalPaisa
      )}`,
      data: { orderId: order.publicId }
    }))
  });
}

export async function confirmOrderAsStaff(
  adminId: bigint,
  publicId: string
) {
  const order = await findOrderForAdmin(publicId);
  if (order.status !== "pending") throw errors.conflict("Only pending orders can be confirmed");
  const payment = order.payments[0];
  if (payment?.method === "cod") {
    throw errors.conflict("The customer must confirm the COD order first");
  }
  if (payment?.status !== "paid") {
    throw errors.conflict("The online payment has not been captured");
  }
  return transition(order.id, "confirmed", adminId, "staff", "Payment verified");
}

export async function advanceOrderAsStaff(
  adminId: bigint,
  publicId: string,
  target: "processing" | "packed" | "ready_for_dispatch" | "delivered" | "completed"
) {
  const order = await findOrderForAdmin(publicId);
  return transition(order.id, target, adminId, "staff", `Staff moved order to ${target}`);
}

export async function expireDueReservations(now = new Date()) {
  const due = await prisma.stockReservation.findMany({
    where: { status: "active", expiresAt: { lt: now } },
    distinct: ["orderId"],
    select: { orderId: true },
    take: 100
  });
  let expired = 0;
  for (const { orderId } of due) {
    await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: bigint }[]>`
        SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE
      `;
      if (locked.length === 0) return;
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { payments: true }
      });
      if (!order || order.status !== "pending") return;
      const payment = order.payments[0];
      if (payment?.status === "paid") return;
      await finishCancellation(
        tx,
        order,
        "Reservation expired before payment or COD confirmation",
        null,
        "system",
        "expired"
      );
      expired += 1;
    });
  }
  return { expired, checked: due.length };
}

export async function getCustomerTracking(userId: bigint, publicId: string) {
  const order = await findOrderForCustomer(userId, publicId);
  return {
    orderNumber: order.orderNumber,
    status: customerStatus(order),
    history: order.history.map((entry) => ({
      status: CUSTOMER_STATUS[entry.toStatus] ?? entry.toStatus,
      at: entry.createdAt.toISOString(),
      source: entry.source
    })),
    shipment: order.shipments[0]
      ? {
          courier: order.shipments[0].courier.name,
          trackingNumber: order.shipments[0].trackingNumber,
          events: order.shipments[0].events.map((event) => ({
            description: event.description,
            location: event.locationText,
            at: event.occurredAt.toISOString()
          }))
        }
      : null
  };
}
