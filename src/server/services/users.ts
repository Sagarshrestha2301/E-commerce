import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { normalizePhone } from "@/lib/phone";

export function addressDto(address: {
  publicId: string;
  label: string | null;
  recipientName: string;
  phone: string;
  province: string;
  district: string;
  municipality: string;
  wardNumber: string | null;
  streetAddress: string;
  landmark: string | null;
  deliveryNotes: string | null;
  isDefault: boolean;
}) {
  return {
    id: address.publicId,
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phone,
    province: address.province,
    district: address.district,
    municipality: address.municipality,
    wardNumber: address.wardNumber,
    streetAddress: address.streetAddress,
    landmark: address.landmark,
    deliveryNotes: address.deliveryNotes,
    isDefault: address.isDefault
  };
}

export async function getProfile(userId: bigint) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      _count: { select: { orders: true, addresses: true } },
      notifications: { where: { readAt: null }, select: { id: true } }
    }
  });
  if (!user) throw errors.notFound("User not found");
  return {
    id: user.publicId,
    phone: user.phone,
    displayName: user.displayName,
    email: user.email,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
    orderCount: user._count.orders,
    addressCount: user._count.addresses,
    unreadNotifications: user.notifications.length
  };
}

export async function updateProfile(
  userId: bigint,
  input: { displayName?: string | null; email?: string | null }
) {
  const email = input.email?.trim().toLowerCase() || null;
  if (email) {
    const existing = await prisma.user.findFirst({
      where: { email, NOT: { id: userId } }
    });
    if (existing) throw errors.conflict("That email is already in use");
  }
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.displayName !== undefined ? { displayName: input.displayName || null } : {}),
      ...(input.email !== undefined ? { email } : {})
    }
  });
  return getProfile(userId);
}

export async function deactivateAccount(userId: bigint) {
  await prisma.$transaction([
    prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() }
    }),
    prisma.user.update({
      where: { id: userId },
      data: { isActive: false, deactivatedAt: new Date() }
    })
  ]);
  return { status: "deactivated" };
}

export async function listAddresses(userId: bigint) {
  const rows = await prisma.userAddress.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }]
  });
  return rows.map(addressDto);
}

export async function createAddress(
  userId: bigint,
  input: {
    label?: string | null;
    recipientName: string;
    phone: string;
    province: string;
    district: string;
    municipality: string;
    wardNumber?: string | null;
    streetAddress: string;
    landmark?: string | null;
    deliveryNotes?: string | null;
    isDefault?: boolean;
  }
) {
  const phone = normalizePhone(input.phone);
  const count = await prisma.userAddress.count({ where: { userId } });
  const isDefault = input.isDefault === true || count === 0;
  return prisma.$transaction(async (tx) => {
    if (isDefault) {
      await tx.userAddress.updateMany({ where: { userId }, data: { isDefault: false } });
    }
    const address = await tx.userAddress.create({
      data: {
        userId,
        label: input.label ?? null,
        recipientName: input.recipientName,
        phone,
        province: input.province,
        district: input.district,
        municipality: input.municipality,
        wardNumber: input.wardNumber ?? null,
        streetAddress: input.streetAddress,
        landmark: input.landmark ?? null,
        deliveryNotes: input.deliveryNotes ?? null,
        isDefault
      }
    });
    return addressDto(address);
  });
}

export async function updateAddress(
  userId: bigint,
  publicId: string,
  input: Partial<{
    label: string | null;
    recipientName: string;
    phone: string;
    province: string;
    district: string;
    municipality: string;
    wardNumber: string | null;
    streetAddress: string;
    landmark: string | null;
    deliveryNotes: string | null;
    isDefault: boolean;
  }>
) {
  const existing = await prisma.userAddress.findFirst({ where: { publicId, userId } });
  if (!existing) throw errors.notFound("Address not found");
  return prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.userAddress.updateMany({ where: { userId }, data: { isDefault: false } });
    }
    const address = await tx.userAddress.update({
      where: { id: existing.id },
      data: {
        ...(input.label !== undefined ? { label: input.label } : {}),
        ...(input.recipientName !== undefined ? { recipientName: input.recipientName } : {}),
        ...(input.phone !== undefined ? { phone: normalizePhone(input.phone) } : {}),
        ...(input.province !== undefined ? { province: input.province } : {}),
        ...(input.district !== undefined ? { district: input.district } : {}),
        ...(input.municipality !== undefined ? { municipality: input.municipality } : {}),
        ...(input.wardNumber !== undefined ? { wardNumber: input.wardNumber } : {}),
        ...(input.streetAddress !== undefined ? { streetAddress: input.streetAddress } : {}),
        ...(input.landmark !== undefined ? { landmark: input.landmark } : {}),
        ...(input.deliveryNotes !== undefined ? { deliveryNotes: input.deliveryNotes } : {}),
        ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {})
      }
    });
    return addressDto(address);
  });
}

export async function deleteAddress(userId: bigint, publicId: string) {
  const existing = await prisma.userAddress.findFirst({ where: { publicId, userId } });
  if (!existing) throw errors.notFound("Address not found");
  await prisma.userAddress.delete({ where: { id: existing.id } });
  if (existing.isDefault) {
    const next = await prisma.userAddress.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" }
    });
    if (next) await prisma.userAddress.update({ where: { id: next.id }, data: { isDefault: true } });
  }
  return { status: "deleted" };
}

export async function setDefaultAddress(userId: bigint, publicId: string) {
  const existing = await prisma.userAddress.findFirst({ where: { publicId, userId } });
  if (!existing) throw errors.notFound("Address not found");
  await prisma.$transaction([
    prisma.userAddress.updateMany({ where: { userId }, data: { isDefault: false } }),
    prisma.userAddress.update({ where: { id: existing.id }, data: { isDefault: true } })
  ]);
  return { status: "updated" };
}

export async function listWishlist(userId: bigint) {
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId },
    include: {
      items: {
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
        },
        orderBy: { createdAt: "desc" }
      }
    }
  });
  if (!wishlist) return [];
  return wishlist.items.map(({ variant }) => {
    const available = variant.inventory
      ? variant.inventory.onHandQty - variant.inventory.reservedQty
      : 0;
    return {
      variantId: variant.publicId,
      productSlug: variant.product.slug,
      productName: variant.product.name,
      image: variant.product.images[0]
        ? variant.product.images[0].imageUrl ?? `/images/${variant.product.images[0].storageKey}`
        : null,
      pricePaisa: Number(variant.priceOverridePaisa ?? variant.product.basePricePaisa),
      options: {
        size: variant.size?.label ?? null,
        color: variant.color?.name ?? null
      },
      isAvailable: variant.isActive && variant.product.status === "active" && available > 0
    };
  });
}

export async function addWishlistItem(userId: bigint, variantPublicId: string) {
  const variant = await prisma.productVariant.findUnique({ where: { publicId: variantPublicId } });
  if (!variant || !variant.isActive) throw errors.notFound("Product option not found");
  const wishlist = await prisma.wishlist.upsert({
    where: { userId },
    create: { userId },
    update: {}
  });
  await prisma.wishlistItem.upsert({
    where: { wishlistId_variantId: { wishlistId: wishlist.id, variantId: variant.id } },
    create: { wishlistId: wishlist.id, variantId: variant.id },
    update: {}
  });
  return { status: "added" };
}

export async function removeWishlistItem(userId: bigint, variantPublicId: string) {
  const wishlist = await prisma.wishlist.findUnique({ where: { userId } });
  const variant = await prisma.productVariant.findUnique({ where: { publicId: variantPublicId } });
  if (!wishlist || !variant) return { status: "removed" };
  await prisma.wishlistItem.deleteMany({
    where: { wishlistId: wishlist.id, variantId: variant.id }
  });
  return { status: "removed" };
}

export async function listCustomersForAdmin(q?: string) {
  return prisma.user.findMany({
    where: {
      ...(q
        ? {
            OR: [
              { phone: { contains: q } },
              { displayName: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } }
            ]
          }
        : {})
    },
    include: {
      _count: { select: { orders: true } },
      orders: {
        select: { grandTotalPaisa: true },
        where: { status: { in: ["delivered", "completed"] } }
      }
    },
    orderBy: { createdAt: "desc" },
    take: 100
  });
}

export async function getCustomerForAdmin(publicId: string) {
  const user = await prisma.user.findUnique({
    where: { publicId },
    include: {
      addresses: true,
      orders: {
        orderBy: { createdAt: "desc" },
        take: 50
      },
      roles: { include: { role: true } }
    }
  });
  if (!user) throw errors.notFound("Customer not found");
  return user;
}
