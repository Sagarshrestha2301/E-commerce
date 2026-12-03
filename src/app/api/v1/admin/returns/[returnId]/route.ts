import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { getReturnForAdmin } from "@/server/services/returns";

export async function GET(
  _req: Request,
  context: { params: Promise<{ returnId: string }> }
) {
  return handle(async () => {
    await requirePermission("returns.read");
    const { returnId } = await context.params;
    const request = await getReturnForAdmin(returnId);
    return ok({
      id: request.publicId,
      orderId: request.order.publicId,
      orderNumber: request.order.orderNumber,
      type: request.requestType,
      status: request.status,
      customerReason: request.customerReason,
      adminNote: request.adminNote,
      items: request.items.map((item) => ({
        id: Number(item.id),
        orderItemId: item.orderItemId.toString(),
        productName: item.orderItem.productName,
        sku: item.orderItem.sku,
        quantity: item.quantity,
        resolution: item.requestedResolution,
        inspectionResult: item.inspectionResult,
        restockQuantity: item.restockQuantity
      }))
    });
  });
}
