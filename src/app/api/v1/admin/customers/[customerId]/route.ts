import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { getCustomerForAdmin } from "@/server/services/users";

export async function GET(
  _req: Request,
  context: { params: Promise<{ customerId: string }> }
) {
  return handle(async () => {
    await requirePermission("customers.read");
    const { customerId } = await context.params;
    const customer = await getCustomerForAdmin(customerId);
    return ok({
      id: customer.publicId,
      phone: customer.phone,
      displayName: customer.displayName,
      email: customer.email,
      isActive: customer.isActive,
      createdAt: customer.createdAt.toISOString(),
      addresses: customer.addresses,
      orders: customer.orders
    });
  });
}
