import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { calculateCouponDiscount, calculateTotals, formatPaisa } from "@/lib/money";
import { orderNumber } from "@/lib/ids";
import { getSetting } from "@/lib/settings";
import { withIdempotency } from "@/lib/idempotency";
import { cartDto } from "@/server/services/cart";
import { notifyStaffOfNewOrder } from "@/server/services/orders";

type CheckoutInput = {
  addressId?: string | null;
  deliveryZoneId?: string | null;
  couponCode?: string | null;
  paymentMethod: "cod" | "esewa" | "khalti";
  customerNote?: string | null;
  expectedGrandTotalPaisa?: number | null;
};

const cartForCheckout = {
  items: {
    include: {
      variant: {
        include: {
          product: { include: { images: true } },
          size: true,
          color: true,
          material: true,
          inventory: true
        }
      }
    }
  }
} satisfies Prisma.CartInclude;

type CheckoutCart = Prisma.CartGetPayload<{ include: typeof cartForCheckout }>;

async function loadCheckoutCart(userId: bigint): Promise<CheckoutCart> {
  const cart = await prisma.cart.findFirst({
    where: { userId, status: "active" },
    include: cartForCheckout,
    orderBy: { createdAt: "desc" }
  });
  if (!cart || cart.items.length === 0) throw errors.badRequest("Your cart is empty");
  return cart;
}

async function resolveAddress(
  client: Prisma.TransactionClient | typeof prisma,
  userId: bigint,
  addressPublicId?: string | null
) {
  if (!addressPublicId) throw errors.badRequest("Select a delivery address");
  const address = await client.userAddress.findFirst({
    where: { publicId: addressPublicId, userId }
  });
  if (!address) throw errors.notFound("Address not found");
  return address;
}

async function resolveZone(
  client: Prisma.TransactionClient | typeof prisma,
  zonePublicId: string | null | undefined,
  address: { province: string; district: string; municipality: string }
) {
  if (zonePublicId) {
    const zone = await client.deliveryZone.findUnique({ where: { publicId: zonePublicId } });
    if (!zone || !zone.isActive || !zone.isServiceable) {
      throw errors.badRequest("The selected delivery zone is not serviceable");
    }
    return zone;
  }
  const zones = await client.deliveryZone.findMany({
    where: { isActive: true, isServiceable: true },
    orderBy: { deliveryFeePaisa: "asc" }
  });
  const match =
    zones.find(
      (zone) =>
        zone.district?.toLowerCase() === address.district.toLowerCase() &&
        (!zone.municipality ||
          zone.municipality.toLowerCase() === address.municipality.toLowerCase())
    ) ??
    zones.find((zone) => zone.province?.toLowerCase() === address.province.toLowerCase()) ??
    zones.find((zone) => !zone.district && !zone.province);
  if (!match) throw errors.badRequest("Delivery is not available to this address yet");
  return match;
}

async function validateCoupon(
  client: Prisma.TransactionClient | typeof prisma,
  code: string,
  userId: bigint,
  subtotalPaisa: number
) {
  const coupon = await client.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
  if (!coupon || !coupon.isActive) throw errors.badRequest("This coupon code is not valid");
  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) throw errors.badRequest("This coupon is not active yet");
  if (coupon.endsAt && coupon.endsAt < now) throw errors.badRequest("This coupon has expired");
  if (subtotalPaisa < Number(coupon.minimumOrderPaisa)) {
    throw errors.badRequest(
      `This coupon requires a minimum order of ${formatPaisa(coupon.minimumOrderPaisa)}`
    );
  }
  if (coupon.usageLimitTotal !== null) {
    const total = await client.couponRedemption.count({ where: { couponId: coupon.id } });
    if (total >= coupon.usageLimitTotal) throw errors.badRequest("This coupon has reached its usage limit");
  }
  if (coupon.usageLimitUser !== null) {
    const used = await client.couponRedemption.count({
      where: { couponId: coupon.id, userId }
    });
    if (used >= coupon.usageLimitUser) throw errors.badRequest("You have already used this coupon");
  }
  const discountPaisa = calculateCouponDiscount(coupon, subtotalPaisa);
  if (discountPaisa <= 0) throw errors.badRequest("This coupon does not apply to your order");
  return { coupon, discountPaisa };
}

function buildQuote(
  cart: CheckoutCart,
  deliveryFeePaisa: number,
  discountPaisa: number,
  couponApplied: boolean
) {
  const lines = cart.items.map((item) => {
    const variant = item.variant;
    const unitPricePaisa = Number(variant.priceOverridePaisa ?? variant.product.basePricePaisa);
    return {
      variantId: variant.publicId,
      productName: variant.product.name,
      quantity: item.quantity,
      unitPricePaisa,
      lineTotalPaisa: unitPricePaisa * item.quantity
    };
  });
  const totals = calculateTotals(lines, { deliveryFeePaisa, discountPaisa });
  return {
    currency: "NPR",
    items: lines,
    ...totals,
    taxIncluded: true,
    couponApplied,
    expiresAt: new Date(Date.now() + 5 * 60_000).toISOString()
  };
}

export async function getCheckoutQuote(userId: bigint, input: CheckoutInput) {
  const cart = await loadCheckoutCart(userId);
  const address = await resolveAddress(prisma, userId, input.addressId);
  const zone = await resolveZone(prisma, input.deliveryZoneId, address);
  for (const item of cart.items) {
    const available = item.variant.inventory
      ? item.variant.inventory.onHandQty - item.variant.inventory.reservedQty
      : 0;
    if (!item.variant.isActive || item.variant.product.status !== "active") {
      throw errors.conflict(`${item.variant.product.name} is no longer available`);
    }
    if (available < item.quantity) {
      throw errors.conflict(`Only ${available} of ${item.variant.product.name} left in stock`);
    }
  }
  const subtotalPaisa = cart.items.reduce(
    (sum, item) =>
      sum + Number(item.variant.priceOverridePaisa ?? item.variant.product.basePricePaisa) * item.quantity,
    0
  );
  let discountPaisa = 0;
  if (input.couponCode) {
    const applied = await validateCoupon(prisma, input.couponCode, userId, subtotalPaisa);
    discountPaisa = applied.discountPaisa;
  }
  return {
    ...buildQuote(cart, Number(zone.deliveryFeePaisa), discountPaisa, Boolean(discountPaisa)),
    deliveryZone: { id: zone.publicId, name: zone.name },
    paymentMethod: input.paymentMethod
  };
}

export async function getCheckoutBootstrap(userId: bigint) {
  const [cart, addresses, zones] = await Promise.all([
    prisma.cart.findFirst({
      where: { userId, status: "active" },
      include: cartForCheckout,
      orderBy: { createdAt: "desc" }
    }),
    prisma.userAddress.findMany({ where: { userId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }),
    prisma.deliveryZone.findMany({
      where: { isActive: true, isServiceable: true },
      orderBy: { deliveryFeePaisa: "asc" }
    })
  ]);
  return {
    cart: cartDto(cart),
    addresses: addresses.map((address) => ({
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
    })),
    deliveryZones: zones.map((zone) => ({
      id: zone.publicId,
      name: zone.name,
      district: zone.district,
      feePaisa: Number(zone.deliveryFeePaisa),
      fee: formatPaisa(zone.deliveryFeePaisa),
      estimatedMinDays: zone.estimatedMinDays,
      estimatedMaxDays: zone.estimatedMaxDays
    }))
  };
}

export async function placeOrder(
  userId: bigint,
  input: CheckoutInput & { termsAccepted: true },
  idempotencyKey: string
) {
  return withIdempotency({
    scope: `checkout:order:${userId}`,
    key: idempotencyKey,
    payload: input,
    run: async () => {
      const [onlineMinutes, codHours] = await Promise.all([
        getSetting<number>("orders.onlineReservationMinutes", 60),
        getSetting<number>("orders.codConfirmationHours", 24)
      ]);

      const result = await prisma.$transaction(
        async (tx) => {
          const cart = await tx.cart.findFirst({
            where: { userId, status: "active" },
            include: cartForCheckout,
            orderBy: { createdAt: "desc" }
          });
          if (!cart || cart.items.length === 0) throw errors.badRequest("Your cart is empty");

          const address = await resolveAddress(tx, userId, input.addressId);
          const zone = await resolveZone(tx, input.deliveryZoneId, address);

          for (const item of cart.items) {
            const available = item.variant.inventory
              ? item.variant.inventory.onHandQty - item.variant.inventory.reservedQty
              : 0;
            if (!item.variant.isActive || item.variant.product.status !== "active") {
              throw errors.conflict(`${item.variant.product.name} is no longer available`);
            }
            if (available < item.quantity) {
              throw errors.conflict(`Only ${available} of ${item.variant.product.name} left in stock`);
            }
          }

          const subtotalPaisa = cart.items.reduce(
            (sum, item) =>
              sum +
              Number(item.variant.priceOverridePaisa ?? item.variant.product.basePricePaisa) *
                item.quantity,
            0
          );

          let couponId: bigint | null = null;
          let discountPaisa = 0;
          if (input.couponCode) {
            const applied = await validateCoupon(tx, input.couponCode, userId, subtotalPaisa);
            couponId = applied.coupon.id;
            discountPaisa = applied.discountPaisa;
          }

          const deliveryFeePaisa = Number(zone.deliveryFeePaisa);
          const totals = calculateTotals(
            cart.items.map((item) => ({
              unitPricePaisa: Number(
                item.variant.priceOverridePaisa ?? item.variant.product.basePricePaisa
              ),
              quantity: item.quantity
            })),
            { deliveryFeePaisa, discountPaisa }
          );

          if (
            input.expectedGrandTotalPaisa !== undefined &&
            input.expectedGrandTotalPaisa !== null &&
            input.expectedGrandTotalPaisa !== totals.grandTotalPaisa
          ) {
            throw errors.priceChanged(
              buildQuote(cart, deliveryFeePaisa, discountPaisa, Boolean(discountPaisa))
            );
          }

          const sorted = [...cart.items].sort((a, b) =>
            a.variantId < b.variantId ? -1 : a.variantId > b.variantId ? 1 : 0
          );
          const reservationExpiresAt = new Date(
            Date.now() +
              (input.paymentMethod === "cod"
                ? Number(codHours) * 3_600_000
                : Number(onlineMinutes) * 60_000)
          );

          for (const item of sorted) {
            const updated = await tx.$executeRaw`
              UPDATE inventory
                 SET reserved_qty = reserved_qty + ${item.quantity}, updated_at = now()
               WHERE variant_id = ${item.variantId}
                 AND on_hand_qty - reserved_qty >= ${item.quantity}
            `;
            if (updated === 0) {
              throw errors.conflict(
                `${item.variant.product.name} just sold out. Update your cart and try again.`
              );
            }
          }

          const number = orderNumber();
          const order = await tx.order.create({
            data: {
              orderNumber: number,
              userId,
              status: "pending",
              currency: "NPR",
              subtotalPaisa: BigInt(totals.subtotalPaisa),
              discountPaisa: BigInt(totals.discountPaisa),
              deliveryFeePaisa: BigInt(totals.deliveryFeePaisa),
              taxPaisa: BigInt(totals.taxPaisa),
              grandTotalPaisa: BigInt(totals.grandTotalPaisa),
              customerNote: input.customerNote ?? null,
              reservationExpiresAt,
              items: {
                create: cart.items.map((item) => ({
                  productId: item.variant.productId,
                  variantId: item.variantId,
                  productName: item.variant.product.name,
                  sku: item.variant.sku,
                  size: item.variant.size?.label ?? null,
                  color: item.variant.color?.name ?? null,
                  material: item.variant.material?.name ?? null,
                  quantity: item.quantity,
                  unitPricePaisa: BigInt(
                    Number(item.variant.priceOverridePaisa ?? item.variant.product.basePricePaisa)
                  ),
                  discountPaisa: 0n,
                  taxPaisa: 0n,
                  lineTotalPaisa: BigInt(
                    Number(item.variant.priceOverridePaisa ?? item.variant.product.basePricePaisa) *
                      item.quantity
                  )
                }))
              },
              address: {
                create: {
                  recipientName: address.recipientName,
                  phone: address.phone,
                  province: address.province,
                  district: address.district,
                  municipality: address.municipality,
                  wardNumber: address.wardNumber,
                  streetAddress: address.streetAddress,
                  landmark: address.landmark,
                  deliveryNotes: address.deliveryNotes
                }
              },
              history: {
                create: {
                  toStatus: "pending",
                  source: "customer",
                  changedBy: userId,
                  reason: "Order placed"
                }
              }
            }
          });

          await tx.stockReservation.createMany({
            data: cart.items.map((item) => ({
              orderId: order.id,
              variantId: item.variantId,
              quantity: item.quantity,
              status: "active",
              expiresAt: reservationExpiresAt
            }))
          });

          const payment = await tx.payment.create({
            data: {
              orderId: order.id,
              method: input.paymentMethod,
              status: "pending",
              amountPaisa: BigInt(totals.grandTotalPaisa),
              currency: "NPR"
            }
          });

          if (couponId) {
            await tx.couponRedemption.create({
              data: {
                couponId,
                userId,
                orderId: order.id,
                discountPaisa: BigInt(discountPaisa)
              }
            });
          }

          await tx.cart.update({ where: { id: cart.id }, data: { status: "converted" } });
          await tx.notification.create({
            data: {
              userId,
              type: "order.placed",
              title: `Order ${number} received`,
              body:
                input.paymentMethod === "cod"
                  ? "Please confirm your Cash on Delivery order so we can start processing it."
                  : "Your order is awaiting payment.",
              data: { orderId: order.publicId }
            }
          });
          await notifyStaffOfNewOrder(tx, {
            publicId: order.publicId,
            orderNumber: order.orderNumber,
            grandTotalPaisa: totals.grandTotalPaisa,
            paymentMethod: input.paymentMethod
          });

          return {
            status: 201,
            body: {
              orderId: order.publicId,
              orderNumber: order.orderNumber,
              status: order.status,
              payment: {
                id: payment.publicId,
                method: payment.method,
                status: payment.status
              },
              grandTotal: {
                amountPaisa: totals.grandTotalPaisa,
                currency: "NPR",
                formatted: formatPaisa(totals.grandTotalPaisa)
              },
              nextAction: input.paymentMethod === "cod" ? "confirm_cod" : "pay"
            }
          };
        },
        { isolationLevel: "Serializable", timeout: 20_000, maxWait: 10_000 }
      );

      return result;
    }
  });
}
