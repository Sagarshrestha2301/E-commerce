import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { normalizePhone } from "@/lib/phone";

export async function submitReview(
  userId: bigint,
  input: { orderItemId: string; rating: number; title?: string | null; body?: string | null }
) {
  const orderItem = await prisma.orderItem.findFirst({
    where: {
      publicId: input.orderItemId,
      order: { userId, status: { in: ["delivered", "completed"] } }
    },
    include: { order: true, product: true }
  });
  if (!orderItem || !orderItem.productId) {
    throw errors.forbidden("Reviews are limited to delivered purchases");
  }
  const existing = await prisma.review.findUnique({
    where: { userId_orderItemId: { userId, orderItemId: orderItem.id } }
  });
  if (existing) throw errors.conflict("You have already reviewed this item");
  const review = await prisma.review.create({
    data: {
      userId,
      productId: orderItem.productId,
      orderItemId: orderItem.id,
      rating: input.rating,
      title: input.title ?? null,
      body: input.body ?? null,
      status: "pending"
    }
  });
  return {
    id: review.publicId,
    status: review.status,
    message: "Thank you. Your review will appear after moderation."
  };
}

export async function updateOwnReview(
  userId: bigint,
  publicId: string,
  input: { rating?: number; title?: string | null; body?: string | null }
) {
  const review = await prisma.review.findFirst({ where: { publicId, userId } });
  if (!review) throw errors.notFound("Review not found");
  if (review.status !== "pending") {
    throw errors.conflict("Published reviews can no longer be edited");
  }
  const updated = await prisma.review.update({
    where: { id: review.id },
    data: {
      ...(input.rating !== undefined ? { rating: input.rating } : {}),
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.body !== undefined ? { body: input.body } : {})
    }
  });
  return { id: updated.publicId, status: updated.status };
}

export async function listNotifications(userId: bigint) {
  const rows = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 100
  });
  return rows.map((row) => ({
    id: row.publicId,
    type: row.type,
    title: row.title,
    body: row.body,
    data: row.data,
    read: row.readAt !== null,
    createdAt: row.createdAt.toISOString()
  }));
}

export async function countUnreadNewOrderAlerts(userId: bigint) {
  return prisma.notification.count({
    where: { userId, type: "order.new", readAt: null }
  });
}

export async function markNotificationRead(userId: bigint, publicId: string) {
  const updated = await prisma.notification.updateMany({
    where: { publicId, userId, readAt: null },
    data: { readAt: new Date() }
  });
  return { updated: updated.count };
}

export async function markAllNotificationsRead(userId: bigint) {
  const updated = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() }
  });
  return { updated: updated.count };
}

export async function createComplaint(input: {
  userId?: bigint | null;
  orderNumber?: string | null;
  contactPhone: string;
  subject: string;
  message: string;
}) {
  const phone = normalizePhone(input.contactPhone);
  const recent = await prisma.complaint.count({
    where: {
      contactPhone: phone,
      createdAt: { gte: new Date(Date.now() - 86_400_000) }
    }
  });
  if (recent >= 3) throw errors.tooMany("Too many complaints from this number today");

  let orderId: bigint | null = null;
  if (input.orderNumber) {
    const order = await prisma.order.findUnique({ where: { orderNumber: input.orderNumber } });
    if (order) orderId = order.id;
  }
  const complaint = await prisma.complaint.create({
    data: {
      userId: input.userId ?? null,
      orderId,
      contactPhone: phone,
      subject: input.subject,
      message: input.message
    }
  });
  return {
    id: complaint.publicId,
    status: complaint.status,
    message: "Your complaint has been received. Our team will contact you."
  };
}

export async function getOwnComplaint(userId: bigint, publicId: string) {
  const complaint = await prisma.complaint.findFirst({ where: { publicId, userId } });
  if (!complaint) throw errors.notFound("Complaint not found");
  return {
    id: complaint.publicId,
    subject: complaint.subject,
    message: complaint.message,
    status: complaint.status,
    resolutionNote: complaint.resolutionNote,
    createdAt: complaint.createdAt.toISOString()
  };
}

export async function listReviewsForAdmin(status?: string) {
  return prisma.review.findMany({
    where: status ? { status } : {},
    include: {
      user: { select: { displayName: true, phone: true } },
      product: { select: { name: true, slug: true } }
    },
    orderBy: { createdAt: "desc" },
    take: 200
  });
}

export async function moderateReview(
  adminId: bigint,
  publicId: string,
  decision: "published" | "rejected" | "hidden"
) {
  const review = await prisma.review.findUnique({ where: { publicId } });
  if (!review) throw errors.notFound("Review not found");
  const updated = await prisma.review.update({
    where: { id: review.id },
    data: { status: decision }
  });
  await prisma.auditLog.create({
    data: {
      actorUserId: adminId,
      action: `review.${decision}`,
      entityType: "review",
      entityId: review.publicId
    }
  });
  return { status: updated.status };
}

export async function listComplaintsForAdmin(status?: string) {
  return prisma.complaint.findMany({
    where: status ? { status } : {},
    include: { user: true },
    orderBy: { createdAt: "desc" },
    take: 200
  });
}

export async function resolveComplaint(
  adminId: bigint,
  publicId: string,
  resolutionNote: string
) {
  const complaint = await prisma.complaint.findUnique({ where: { publicId } });
  if (!complaint) throw errors.notFound("Complaint not found");
  await prisma.complaint.update({
    where: { id: complaint.id },
    data: {
      status: "resolved",
      resolutionNote,
      resolvedAt: new Date()
    }
  });
  if (complaint.userId) {
    await prisma.notification.create({
      data: {
        userId: complaint.userId,
        type: "complaint.resolved",
        title: "Your complaint was resolved",
        body: resolutionNote,
        data: { complaintId: complaint.publicId }
      }
    });
  }
  await prisma.auditLog.create({
    data: {
      actorUserId: adminId,
      action: "complaint.resolved",
      entityType: "complaint",
      entityId: complaint.publicId
    }
  });
  return { status: "resolved" };
}
