import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { formatPaisa } from "@/lib/money";
import { variantAvailable } from "@/server/services/catalog";

export type CartOwner = { userId: bigint } | { guestTokenHash: string };

const cartInclude = {
  items: {
    orderBy: { addedAt: "asc" },
    include: {
      variant: {
        include: {
          product: { include: { images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] } } },
          size: true,
          color: true,
          material: true,
          inventory: true
        }
      }
    }
  }
} satisfies Prisma.CartInclude;

type CartWithItems = Prisma.CartGetPayload<{ include: typeof cartInclude }>;

function ownerWhere(owner: CartOwner): Prisma.CartWhereInput {
  return "userId" in owner
    ? { userId: owner.userId, status: "active" }
    : { guestTokenHash: owner.guestTokenHash, status: "active" };
}

export async function getActiveCart(owner: CartOwner, includeItems = false) {
  return prisma.cart.findFirst({
    where: ownerWhere(owner),
    include: includeItems ? cartInclude : undefined,
    orderBy: { createdAt: "desc" }
  });
}

export async function getOrCreateCart(owner: CartOwner) {
  const existing = await getActiveCart(owner);
  if (existing) return existing;
  return prisma.cart.create({
    data:
      "userId" in owner
        ? { userId: owner.userId }
        : { guestTokenHash: owner.guestTokenHash, expiresAt: new Date(Date.now() + 30 * 86_400_000) }
  });
}

export function cartDto(cart: CartWithItems | null) {
  if (!cart) {
    return {
      id: null,
      items: [],
      subtotal: { amountPaisa: 0, currency: "NPR", formatted: formatPaisa(0) },
      currency: "NPR",
      itemCount: 0,
      checkoutReady: false
    };
  }
  const items = cart.items.map((item) => {
    const variant = item.variant;
    const product = variant.product;
    const unitPrice = Number(variant.priceOverridePaisa ?? product.basePricePaisa);
    const available = variantAvailable(variant);
    const active = variant.isActive && product.status === "active";
    return {
      id: String(item.id),
      variantId: variant.publicId,
      productSlug: product.slug,
      productName: product.name,
      image: product.images[0]
        ? product.images[0].imageUrl ?? `/images/${product.images[0].storageKey}`
        : null,
      options: {
        size: variant.size?.label ?? null,
        color: variant.color?.name ?? null,
        colorHex: variant.color?.hexValue ?? null,
        material: variant.material?.name ?? null
      },
      quantity: item.quantity,
      unitPrice: {
        amountPaisa: unitPrice,
        currency: product.currency,
        formatted: formatPaisa(unitPrice)
      },
      lineTotal: {
        amountPaisa: unitPrice * item.quantity,
        currency: product.currency,
        formatted: formatPaisa(unitPrice * item.quantity)
      },
      availableQuantity: Math.min(available, 20),
      isAvailable: active && available >= item.quantity,
      warning: !active
        ? "This item is no longer available"
        : available < item.quantity
          ? `Only ${available} left in stock`
          : null
    };
  });
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal.amountPaisa, 0);
  return {
    id: cart.publicId,
    items,
    subtotal: { amountPaisa: subtotal, currency: cart.currency, formatted: formatPaisa(subtotal) },
    currency: cart.currency,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    checkoutReady: items.length > 0 && items.every((item) => item.isAvailable)
  };
}

export async function getCartDto(owner: CartOwner) {
  const cart = (await getActiveCart(owner, true)) as CartWithItems | null;
  return cartDto(cart);
}

export async function addCartItem(owner: CartOwner, variantPublicId: string, quantity: number) {
  const variant = await prisma.productVariant.findUnique({
    where: { publicId: variantPublicId },
    include: { product: true, inventory: true }
  });
  if (!variant || !variant.isActive || variant.product.status !== "active") {
    throw errors.notFound("This product option is not available");
  }
  const cart = await getOrCreateCart(owner);
  const existing = await prisma.cartItem.findUnique({
    where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } }
  });
  const requested = quantity + (existing?.quantity ?? 0);
  const available = variant.inventory
    ? variant.inventory.onHandQty - variant.inventory.reservedQty
    : 0;
  if (requested > available) {
    throw errors.conflict(
      available > 0 ? `Only ${available} item(s) available` : "This item is out of stock"
    );
  }
  if (requested > 20) throw errors.badRequest("Maximum 20 units per item");

  await prisma.cartItem.upsert({
    where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } },
    create: { cartId: cart.id, variantId: variant.id, quantity },
    update: { quantity: { increment: quantity } }
  });
  return getCartDto(owner);
}

export async function updateCartItem(owner: CartOwner, cartItemId: bigint, quantity: number) {
  const cart = await getActiveCart(owner);
  if (!cart) throw errors.notFound("Cart not found");
  const item = await prisma.cartItem.findFirst({
    where: { id: cartItemId, cartId: cart.id },
    include: { variant: { include: { inventory: true } } }
  });
  if (!item) throw errors.notFound("Cart item not found");

  if (quantity === 0) {
    await prisma.cartItem.delete({ where: { id: item.id } });
    return getCartDto(owner);
  }
  const available = item.variant.inventory
    ? item.variant.inventory.onHandQty - item.variant.inventory.reservedQty
    : 0;
  if (quantity > available) {
    throw errors.conflict(available > 0 ? `Only ${available} item(s) available` : "Out of stock");
  }
  await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
  return getCartDto(owner);
}

export async function removeCartItem(owner: CartOwner, cartItemId: bigint) {
  const cart = await getActiveCart(owner);
  if (!cart) throw errors.notFound("Cart not found");
  await prisma.cartItem.deleteMany({ where: { id: cartItemId, cartId: cart.id } });
  return getCartDto(owner);
}

export async function clearCart(owner: CartOwner) {
  const cart = await getActiveCart(owner);
  if (cart) await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  return getCartDto(owner);
}

export async function mergeGuestCart(userId: bigint, guestToken: string | null) {
  if (!guestToken) return getCartDto({ userId });
  const { sha256 } = await import("@/lib/ids");
  const guestHash = sha256(guestToken);
  const guest = await prisma.cart.findFirst({
    where: { guestTokenHash: guestHash, status: "active" },
    include: cartInclude
  });
  if (!guest) return getCartDto({ userId });

  const userCart = await getOrCreateCart({ userId });
  await prisma.$transaction(async (tx) => {
    for (const item of guest.items as CartWithItems["items"]) {
      if (!item.variant.isActive || item.variant.product.status !== "active") continue;
      const inventory = item.variant.inventory;
      const available = inventory ? inventory.onHandQty - inventory.reservedQty : 0;
      if (available <= 0) continue;
      const existing = await tx.cartItem.findUnique({
        where: { cartId_variantId: { cartId: userCart.id, variantId: item.variantId } }
      });
      const quantity = Math.min(20, available, (existing?.quantity ?? 0) + item.quantity);
      await tx.cartItem.upsert({
        where: { cartId_variantId: { cartId: userCart.id, variantId: item.variantId } },
        create: { cartId: userCart.id, variantId: item.variantId, quantity },
        update: { quantity }
      });
    }
    await tx.cart.update({ where: { id: guest.id }, data: { status: "converted" } });
  });
  return getCartDto({ userId });
}
