import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { addressSchema } from "@/lib/validation";
import { deleteAddress, updateAddress } from "@/server/services/users";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { addressDto } from "@/server/services/users";

export async function GET(
  _req: Request,
  context: { params: Promise<{ addressId: string }> }
) {
  return handle(async () => {
    const auth = await requireUser();
    const { addressId } = await context.params;
    const address = await prisma.userAddress.findFirst({
      where: { publicId: addressId, userId: auth.userId }
    });
    if (!address) throw errors.notFound("Address not found");
    return ok(addressDto(address));
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ addressId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const { addressId } = await context.params;
    const input = addressSchema.partial().parse(await req.json());
    return ok(await updateAddress(auth.userId, addressId, input));
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ addressId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const { addressId } = await context.params;
    return ok(await deleteAddress(auth.userId, addressId));
  });
}
