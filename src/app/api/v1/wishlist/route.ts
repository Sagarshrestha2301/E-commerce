import { z } from "zod";
import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import {
  addWishlistItem,
  listWishlist,
  removeWishlistItem
} from "@/server/services/users";

export async function GET() {
  return handle(async () => {
    const auth = await requireUser();
    return ok(await listWishlist(auth.userId));
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const { variantId } = z.object({ variantId: z.string().uuid() }).parse(await req.json());
    return ok(await addWishlistItem(auth.userId, variantId));
  });
}

export async function DELETE(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const { variantId } = z.object({ variantId: z.string().uuid() }).parse(await req.json());
    return ok(await removeWishlistItem(auth.userId, variantId));
  });
}
