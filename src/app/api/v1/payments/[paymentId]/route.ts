import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { getOwnPayment } from "@/server/services/payments";

export async function GET(
  _req: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  return handle(async () => {
    const auth = await requireUser();
    const { paymentId } = await context.params;
    const payment = await getOwnPayment(auth.userId, paymentId);
    return ok({
      id: payment.publicId,
      orderId: payment.order.publicId,
      orderNumber: payment.order.orderNumber,
      method: payment.method,
      status: payment.status,
      amountPaisa: Number(payment.amountPaisa),
      currency: payment.currency,
      providerReference: payment.providerReference,
      paidAt: payment.paidAt?.toISOString() ?? null,
      attempts: payment.attempts.map((attempt) => ({
        reference: attempt.requestReference,
        status: attempt.status,
        attemptNumber: attempt.attemptNumber
      })),
      refunds: payment.refunds.map((refund) => ({
        id: refund.publicId,
        amountPaisa: Number(refund.amountPaisa),
        status: refund.status
      }))
    });
  });
}
