import { createHmac, timingSafeEqual } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { formatPaisa } from "@/lib/money";
import { randomToken } from "@/lib/ids";
import { getProviderAdapter } from "@/server/modules/payments/providers";

type Provider = "esewa" | "khalti";

function webhookSecret() {
  return process.env.PAYMENT_WEBHOOK_SECRET ?? "development-payment-webhook-secret";
}

export function signProviderEvent(input: {
  provider: string;
  eventId: string;
  transactionId: string;
  amountPaisa: number;
  status: string;
}) {
  return createHmac("sha256", webhookSecret())
    .update(
      `${input.provider}:${input.eventId}:${input.transactionId}:${input.amountPaisa}:${input.status}`
    )
    .digest("hex");
}

function verifySignature(input: {
  provider: string;
  eventId: string;
  transactionId: string;
  amountPaisa: number;
  status: string;
  signature: string;
}) {
  const expected = Buffer.from(signProviderEvent(input));
  const provided = Buffer.from(input.signature);
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}

export async function getOwnPayment(userId: bigint, publicId: string) {
  const payment = await prisma.payment.findFirst({
    where: { publicId, order: { userId } },
    include: { attempts: { orderBy: { attemptNumber: "asc" } }, refunds: true, order: true }
  });
  if (!payment) throw errors.notFound("Payment not found");
  return payment;
}

export async function startPaymentAttempt(userId: bigint, paymentPublicId: string) {
  const payment = await prisma.payment.findFirst({
    where: { publicId: paymentPublicId, order: { userId } },
    include: { order: true, attempts: { orderBy: { attemptNumber: "desc" }, take: 1 } }
  });
  if (!payment) throw errors.notFound("Payment not found");
  if (payment.method === "cod") throw errors.badRequest("COD orders do not use online payment");
  if (payment.status === "paid") throw errors.conflict("This payment is already complete");
  if (["cancelled", "refunded"].includes(payment.order.status)) {
    throw errors.conflict("This order can no longer be paid");
  }

  const attempt = await prisma.paymentAttempt.create({
    data: {
      paymentId: payment.id,
      attemptNumber: (payment.attempts[0]?.attemptNumber ?? 0) + 1,
      status: "initiated",
      amountPaisa: payment.amountPaisa,
      currency: payment.currency,
      requestReference: randomToken(24)
    }
  });

  const reference = attempt.requestReference ?? "";
  const amountPaisa = Number(payment.amountPaisa);
  const adapter = getProviderAdapter(payment.method);

  // Real adapter when the provider credentials exist; otherwise development and
  // tests keep the sandbox simulator. Either way no financial state is set from
  // a browser redirect — the return handler verifies server-to-server.
  if (adapter?.isConfigured()) {
    try {
      const initiation = await adapter.initiate({
        reference,
        amountPaisa,
        orderNumber: payment.order.orderNumber,
        orderPublicId: payment.order.publicId
      });
      return {
        attemptId: reference,
        provider: payment.method as Provider,
        status: attempt.status,
        amountPaisa,
        mode: initiation.kind,
        // eSewa has no hosted checkout: the customer is sent to a page that
        // POSTs the signed form. Khalti returns its own hosted URL.
        checkoutUrl:
          initiation.kind === "form"
            ? `/checkout/payment/redirect?ref=${encodeURIComponent(reference)}`
            : initiation.url
      };
    } catch (error) {
      await prisma.paymentAttempt.update({
        where: { id: attempt.id },
        data: {
          status: "failed",
          completedAt: new Date(),
          failureCode: "PROVIDER_INITIATION_FAILED",
          failureMessage: error instanceof Error ? error.message : "Provider initiation failed"
        }
      });
      throw error;
    }
  }

  return {
    attemptId: reference,
    provider: payment.method as Provider,
    status: attempt.status,
    amountPaisa,
    mode: "sandbox",
    checkoutUrl: `/checkout/payment/simulate?ref=${encodeURIComponent(reference)}`
  };
}

/**
 * Rebuilds the signed eSewa form for the redirect page. The payload is
 * deterministic, so a refresh re-posts the same transaction instead of creating
 * a second attempt.
 */
export async function getProviderCheckoutForm(userId: bigint, reference: string) {
  const attempt = await getAttemptByReference(reference);
  if (attempt.payment.order.userId !== userId) {
    throw errors.notFound("Payment attempt not found");
  }
  if (attempt.payment.status === "paid") {
    throw errors.conflict("This payment is already complete");
  }
  const adapter = getProviderAdapter(attempt.payment.method);
  if (!adapter?.isConfigured()) {
    throw errors.notFound("This payment provider is not configured");
  }
  const initiation = await adapter.initiate({
    reference,
    amountPaisa: Number(attempt.amountPaisa),
    orderNumber: attempt.payment.order.orderNumber,
    orderPublicId: attempt.payment.order.publicId
  });
  if (initiation.kind !== "form") {
    throw errors.badRequest("This provider uses a hosted checkout page");
  }
  return {
    provider: attempt.payment.method,
    orderNumber: attempt.payment.order.orderNumber,
    amountPaisa: Number(attempt.amountPaisa),
    action: initiation.action,
    fields: initiation.fields
  };
}

export async function getAttemptByReference(reference: string) {
  const attempt = await prisma.paymentAttempt.findFirst({
    where: { requestReference: reference },
    include: { payment: { include: { order: true } } }
  });
  if (!attempt) throw errors.notFound("Payment attempt not found");
  return attempt;
}

export async function getOwnAttempt(userId: bigint, reference: string) {
  const attempt = await getAttemptByReference(reference);
  if (attempt.payment.order.userId !== userId) throw errors.notFound("Payment attempt not found");
  return {
    reference,
    provider: attempt.payment.method,
    status: attempt.status,
    amountPaisa: Number(attempt.amountPaisa),
    amount: formatPaisa(attempt.amountPaisa),
    orderNumber: attempt.payment.order.orderNumber,
    orderId: attempt.payment.order.publicId,
    paymentStatus: attempt.payment.status
  };
}

async function applySuccessfulPayment(
  tx: Prisma.TransactionClient,
  paymentId: bigint,
  transactionId: string
) {
  const locked = await tx.$queryRaw<{ id: bigint; status: string }[]>`
    SELECT id, status FROM payments WHERE id = ${paymentId} FOR UPDATE
  `;
  if (locked.length === 0) throw errors.notFound("Payment not found");
  const payment = await tx.payment.findUnique({
    where: { id: paymentId },
    include: { order: true }
  });
  if (!payment) throw errors.notFound("Payment not found");
  if (payment.status === "paid" || payment.status === "partially_refunded" || payment.status === "refunded") {
    return { duplicate: true, orderId: payment.order.publicId };
  }

  await tx.payment.update({
    where: { id: payment.id },
    data: {
      status: "paid",
      paidAt: new Date(),
      providerReference: transactionId
    }
  });

  if (payment.order.status === "pending") {
    await tx.order.update({
      where: { id: payment.orderId },
      data: { status: "confirmed", confirmedAt: new Date(), reservationExpiresAt: null }
    });
    await tx.stockReservation.updateMany({
      where: { orderId: payment.orderId, status: "active" },
      data: { expiresAt: null }
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId: payment.orderId,
        fromStatus: "pending",
        toStatus: "confirmed",
        reason: "Online payment verified",
        source: "provider"
      }
    });
    await tx.notification.create({
      data: {
        userId: payment.order.userId,
        type: "payment.paid",
        title: `Payment received for ${payment.order.orderNumber}`,
        body: "Your payment was verified. We are preparing your order.",
        data: { orderId: payment.order.publicId }
      }
    });
  } else if (payment.order.status === "cancelled") {
    // Late capture after cancellation: money was taken, so create a refund
    // obligation instead of silently changing the cancelled order.
    await tx.refund.create({
      data: {
        paymentId: payment.id,
        amountPaisa: payment.amountPaisa,
        currency: payment.currency,
        method: "original_payment",
        status: "pending",
        reason: "Late payment captured after order cancellation"
      }
    });
    await tx.notification.create({
      data: {
        userId: payment.order.userId,
        type: "payment.reconciliation",
        title: "Late payment received",
        body: "Your payment arrived after the order was cancelled. A refund has been opened.",
        data: { orderId: payment.order.publicId }
      }
    });
    return { duplicate: false, late: true, orderId: payment.order.publicId };
  }

  return { duplicate: false, late: false, orderId: payment.order.publicId };
}

/** Dev/sandbox simulator: settles an attempt owned by the signed-in customer. */
export async function simulateAttempt(
  userId: bigint,
  reference: string,
  outcome: "success" | "failure"
) {
  if (process.env.NODE_ENV === "production" && process.env.PAYMENT_SANDBOX !== "true") {
    throw errors.forbidden("The payment simulator is disabled");
  }
  const attempt = await getAttemptByReference(reference);
  if (attempt.payment.order.userId !== userId) throw errors.notFound("Payment attempt not found");

  if (outcome === "failure") {
    await prisma.$transaction(async (tx) => {
      await tx.paymentAttempt.update({
        where: { id: attempt.id },
        data: {
          status: "failed",
          completedAt: new Date(),
          failureCode: "SIMULATED_FAILURE",
          failureMessage: "The customer cancelled the sandbox payment"
        }
      });
      const successful = await tx.paymentAttempt.count({
        where: { paymentId: attempt.paymentId, status: "succeeded" }
      });
      if (successful === 0) {
        await tx.payment.update({
          where: { id: attempt.paymentId },
          data: { status: "failed" }
        });
      }
    });
    return { status: "failed" };
  }

  const transactionId = `SBX-${randomToken(12)}`;
  return prisma.$transaction(async (tx) => {
    if (attempt.status === "succeeded") {
      return { status: "paid", duplicate: true };
    }
    if (attempt.status === "failed" || attempt.status === "expired") {
      throw errors.conflict("This payment attempt is closed. Start a new attempt.");
    }
    const result = await applySuccessfulPayment(tx, attempt.paymentId, transactionId);
    await tx.paymentAttempt.update({
      where: { id: attempt.id },
      data: {
        status: "succeeded",
        completedAt: new Date(),
        providerTransactionId: transactionId
      }
    });
    return { status: "paid", ...result };
  });
}

/**
 * Handles a real provider browser return (eSewa `data`, Khalti `pidx`).
 *
 * The query string is never trusted. The adapter verifies the signature and
 * asks the provider server-to-server, and only the verified answer is allowed to
 * move money. Settlement reuses `applySuccessfulPayment`, so duplicate, late and
 * post-cancellation behaviour is identical to the webhook path.
 */
export async function settleProviderReturn(
  provider: string,
  reference: string,
  params: URLSearchParams
) {
  const adapter = getProviderAdapter(provider);
  if (!adapter?.isConfigured()) throw errors.notFound("Unknown payment provider");

  const attempt = await getAttemptByReference(reference);
  if (attempt.payment.method !== provider) throw errors.badRequest("Provider mismatch");

  const verification = await adapter.verifyReturn(params, reference);
  const orderId = attempt.payment.order.publicId;

  // Keep an audit trail of every verified return, keyed so a refresh or a
  // duplicate callback cannot be processed twice.
  const eventId =
    verification.transactionId ?? `${provider}:${reference}:${verification.outcome}`;
  const event = await prisma.paymentProviderEvent.upsert({
    where: {
      provider_providerEventId: {
        provider,
        providerEventId: eventId
      }
    },
    create: {
      provider,
      providerEventId: eventId,
      eventType: `return.${verification.outcome}`,
      paymentId: attempt.paymentId,
      payload: verification.raw as never,
      signatureValid: true
    },
    update: {}
  });
  if (event.processedAt) return { status: "duplicate", orderId };

  if (verification.outcome === "pending") {
    return { status: "pending", orderId };
  }

  if (verification.outcome === "failed") {
    await prisma.$transaction(async (tx) => {
      await tx.paymentAttempt.updateMany({
        where: { id: attempt.id, status: "initiated" },
        data: {
          status: "failed",
          completedAt: new Date(),
          failureCode: "PROVIDER_DECLINED",
          failureMessage: "The provider reported that the payment did not complete"
        }
      });
      const successful = await tx.paymentAttempt.count({
        where: { paymentId: attempt.paymentId, status: "succeeded" }
      });
      if (successful === 0) {
        await tx.payment.updateMany({
          where: { id: attempt.paymentId, status: "pending" },
          data: { status: "failed" }
        });
      }
    });
    await prisma.paymentProviderEvent.update({
      where: { id: event.id },
      data: { processedAt: new Date() }
    });
    return { status: "failed", orderId };
  }

  // Verified as paid: the provider's amount and reference must match ours.
  if (verification.amountPaisa === null || verification.amountPaisa !== Number(attempt.amountPaisa)) {
    throw errors.badRequest("Payment amount does not match the order");
  }
  if (!verification.transactionId) {
    throw errors.badRequest("The provider did not return a transaction id");
  }

  const result = await prisma.$transaction(async (tx) => {
    const settled = await applySuccessfulPayment(tx, attempt.paymentId, verification.transactionId!);
    await tx.paymentAttempt.updateMany({
      where: { id: attempt.id, status: { not: "succeeded" } },
      data: {
        status: "succeeded",
        completedAt: new Date(),
        providerTransactionId: verification.transactionId
      }
    });
    return settled;
  });

  await prisma.paymentProviderEvent.update({
    where: { id: event.id },
    data: { processedAt: new Date() }
  });

  return {
    status: "paid",
    orderId: result.orderId,
    duplicate: "duplicate" in result ? result.duplicate : false
  };
}

export async function handleProviderCallback(input: {
  provider: Provider;
  eventId: string;
  eventType: string;
  transactionId: string;
  paymentPublicId: string;
  amountPaisa: number;
  currency: string;
  status: "success" | "failure";
  signature: string;
  payload: unknown;
}) {
  const signatureValid = verifySignature(input);
  const payment = await prisma.payment.findUnique({
    where: { publicId: input.paymentPublicId },
    include: { order: true }
  });
  if (!payment) throw errors.notFound("Payment not found");

  const event = await prisma.paymentProviderEvent.upsert({
    where: {
      provider_providerEventId: {
        provider: input.provider,
        providerEventId: input.eventId
      }
    },
    create: {
      provider: input.provider,
      providerEventId: input.eventId,
      eventType: input.eventType,
      paymentId: payment.id,
      payload: input.payload as never,
      signatureValid
    },
    update: {}
  });
  if (event.processedAt) return { status: "duplicate" };

  try {
    if (!signatureValid) throw errors.badRequest("Invalid provider signature");
    if (payment.method !== input.provider) throw errors.badRequest("Provider mismatch");
    if (Number(payment.amountPaisa) !== input.amountPaisa) {
      throw errors.badRequest("Payment amount does not match the order");
    }
    if (payment.currency !== input.currency) throw errors.badRequest("Currency mismatch");

    const result = await prisma.$transaction(async (tx) => {
      if (input.status === "failure") {
        // Only a payment that has not settled may fail. A late/out-of-order
        // failure event must never regress a paid or refunded payment.
        const changed = await tx.payment.updateMany({
          where: { id: payment.id, status: "pending" },
          data: { status: "failed" }
        });
        return { status: changed.count > 0 ? "failed" : "ignored" };
      }
      return applySuccessfulPayment(tx, payment.id, input.transactionId);
    });
    await prisma.paymentProviderEvent.update({
      where: { id: event.id },
      data: { processedAt: new Date() }
    });
    return result;
  } catch (error) {
    await prisma.paymentProviderEvent.update({
      where: { id: event.id },
      data: {
        processingError: error instanceof Error ? error.message : "Unknown error"
      }
    });
    throw error;
  }
}

export async function createRefund(
  adminId: bigint,
  paymentPublicId: string,
  input: {
    amountPaisa: number;
    reason: string;
    method?: "original_payment" | "bank_transfer" | "manual";
    bankReference?: string | null;
    returnRequestId?: string | null;
  }
) {
  return prisma.$transaction(async (tx) => {
    const found = await tx.payment.findUnique({ where: { publicId: paymentPublicId } });
    if (!found) throw errors.notFound("Payment not found");
    await tx.$queryRaw`SELECT id FROM payments WHERE id = ${found.id} FOR UPDATE`;
    const payment = await tx.payment.findUnique({
      where: { id: found.id },
      include: { refunds: true, order: true }
    });
    if (!payment) throw errors.notFound("Payment not found");
    if (!["paid", "partially_refunded"].includes(payment.status)) {
      throw errors.conflict("Only captured payments can be refunded");
    }
    const committed = payment.refunds
      .filter((refund) => ["pending", "processing", "completed"].includes(refund.status))
      .reduce((sum, refund) => sum + Number(refund.amountPaisa), 0);
    const remaining = Number(payment.amountPaisa) - committed;
    if (input.amountPaisa > remaining) {
      throw errors.badRequest(`Only ${formatPaisa(remaining)} remains refundable`);
    }

    let returnRequestId: bigint | null = null;
    if (input.returnRequestId) {
      const request = await tx.returnRequest.findUnique({
        where: { publicId: input.returnRequestId }
      });
      if (!request || request.orderId !== payment.orderId) {
        throw errors.badRequest("Return request does not match this order");
      }
      returnRequestId = request.id;
    }

    const method =
      input.method ?? (payment.method === "cod" ? "bank_transfer" : "original_payment");
    const refund = await tx.refund.create({
      data: {
        paymentId: payment.id,
        returnRequestId,
        amountPaisa: BigInt(input.amountPaisa),
        currency: payment.currency,
        method,
        status: "processing",
        bankReference: input.bankReference ?? null,
        reason: input.reason,
        initiatedBy: adminId
      }
    });
    return {
      id: refund.publicId,
      status: refund.status,
      amountPaisa: Number(refund.amountPaisa),
      amount: formatPaisa(refund.amountPaisa),
      method,
      remainingAfterPaisa: remaining - input.amountPaisa
    };
  });
}

export async function completeRefund(
  adminId: bigint,
  refundPublicId: string,
  bankReference?: string | null
) {
  const existing = await prisma.refund.findUnique({
    where: { publicId: refundPublicId },
    include: { payment: { include: { refunds: true } } }
  });
  if (!existing) throw errors.notFound("Refund not found");
  if (existing.status === "completed") return { status: "completed" };
  // "failed" is retryable: the admin sees the provider's error on the refunds
  // screen and can send the refund again.
  if (!["pending", "processing", "failed"].includes(existing.status)) {
    throw errors.conflict("This refund cannot be completed");
  }

  // Cash refunds leave the payment system, so the bank transfer must be
  // traceable before the refund is recorded as completed.
  const reference = bankReference ?? existing.bankReference;
  if (existing.method === "bank_transfer" && !reference) {
    throw errors.badRequest("Record the bank transfer reference before completing this refund");
  }

  // Ask the provider to move the money *before* the database transaction, so a
  // slow or failing provider cannot hold row locks. Khalti is the only provider
  // with a refund API; eSewa and COD stay manual.
  const adapter = getProviderAdapter(existing.payment.method);
  const capturedAmount = Number(existing.payment.amountPaisa);
  const refundedBefore = existing.payment.refunds
    .filter(
      (item) => item.id !== existing.id && ["pending", "processing", "completed"].includes(item.status)
    )
    .reduce((sum, item) => sum + Number(item.amountPaisa), 0);
  const isFull = refundedBefore + Number(existing.amountPaisa) >= capturedAmount;

  let providerRefundId: string | null = null;
  if (
    existing.method === "original_payment" &&
    adapter?.isConfigured() &&
    existing.payment.providerReference
  ) {
    try {
      const result = await adapter.refund({
        transactionId: existing.payment.providerReference,
        amountPaisa: Number(existing.amountPaisa),
        isFull
      });
      providerRefundId = result.providerRefundId;
    } catch (error) {
      await prisma.refund.update({
        where: { id: existing.id },
        data: {
          status: "failed",
          failureMessage: error instanceof Error ? error.message : "Provider refund failed"
        }
      });
      throw error;
    }
  }

  return prisma.$transaction(async (tx) => {
    const found = await tx.refund.findUnique({ where: { publicId: refundPublicId } });
    if (!found) throw errors.notFound("Refund not found");
    if (found.status === "completed") return { status: "completed" };
    const refund = await tx.refund.update({
      where: { id: found.id },
      data: {
        status: "completed",
        completedAt: new Date(),
        bankReference: reference,
        providerRefundId: providerRefundId ?? found.providerRefundId,
        failureMessage: null
      }
    });
    const payment = await tx.payment.findUnique({
      where: { id: found.paymentId },
      include: { refunds: true }
    });
    if (payment) {
      const completed = payment.refunds
        .filter((item) => item.status === "completed")
        .reduce((sum, item) => sum + Number(item.amountPaisa), 0);
      const status = completed >= Number(payment.amountPaisa) ? "refunded" : "partially_refunded";
      await tx.payment.update({ where: { id: payment.id }, data: { status } });
    }
    await tx.auditLog.create({
      data: {
        actorUserId: adminId,
        action: "refund.completed",
        entityType: "refund",
        entityId: refund.publicId,
        afterData: {
          status: "completed",
          bankReference: refund.bankReference,
          providerRefundId: refund.providerRefundId,
          provider: providerRefundId ? existing.payment.method : "manual"
        }
      }
    });
    return {
      status: "completed",
      provider: providerRefundId ? existing.payment.method : "manual",
      providerRefundId
    };
  });
}

export async function listPaymentsForAdmin(filters: { q?: string; status?: string; method?: string }) {
  return prisma.payment.findMany({
    where: {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.method ? { method: filters.method } : {}),
      ...(filters.q
        ? {
            OR: [
              { order: { orderNumber: { contains: filters.q, mode: "insensitive" } } },
              { providerReference: { contains: filters.q, mode: "insensitive" } }
            ]
          }
        : {})
    },
    include: { order: { include: { user: true } }, refunds: true, attempts: true },
    orderBy: { createdAt: "desc" },
    take: 100
  });
}

export async function listRefundsForAdmin() {
  return prisma.refund.findMany({
    include: {
      payment: { include: { order: { include: { user: true } } } },
      returnRequest: true
    },
    orderBy: { createdAt: "desc" },
    take: 100
  });
}
