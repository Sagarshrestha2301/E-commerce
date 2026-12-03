import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { listCustomersForAdmin } from "@/server/services/users";

export async function GET(req: Request) {
  return handle(async () => {
    await requirePermission("customers.read");
    const url = new URL(req.url);
    const customers = await listCustomersForAdmin(url.searchParams.get("q") ?? undefined);
    return ok(
      customers.map((customer) => ({
        id: customer.publicId,
        phone: customer.phone,
        displayName: customer.displayName,
        email: customer.email,
        orderCount: customer._count.orders,
        deliveredValuePaisa: customer.orders.reduce(
          (sum, order) => sum + Number(order.grandTotalPaisa),
          0
        ),
        createdAt: customer.createdAt.toISOString()
      }))
    );
  });
}
