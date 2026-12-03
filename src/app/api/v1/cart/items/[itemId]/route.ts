import { handle, ok, assertSameOrigin } from "@/lib/api";
import { cartUpdateSchema } from "@/lib/validation";
import { resolveCartOwner } from "@/lib/request-auth";
import { removeCartItem, updateCartItem } from "@/server/services/cart";
import { errors } from "@/lib/errors";

async function itemId(context: { params: Promise<{ itemId: string }> }) {
  const { itemId } = await context.params;
  if (!/^\d+$/.test(itemId)) throw errors.badRequest("Invalid cart item");
  return BigInt(itemId);
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const input = cartUpdateSchema.parse(await req.json());
    return ok(await updateCartItem(await resolveCartOwner(), await itemId(context), input.quantity));
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    return ok(await removeCartItem(await resolveCartOwner(), await itemId(context)));
  });
}
