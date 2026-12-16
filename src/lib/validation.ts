import { z } from "zod";

export const phoneSchema = z.string().trim().min(8, "Phone number is required").max(20);

export const otpRequestSchema = z.object({ phone: phoneSchema });
export const otpVerifySchema = z.object({
  phone: phoneSchema,
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code")
});

export const addressSchema = z.object({
  label: z.string().trim().max(50).optional().nullable(),
  recipientName: z.string().trim().min(2, "Recipient name is required").max(120),
  phone: phoneSchema,
  province: z.string().trim().min(2, "Province is required").max(100),
  district: z.string().trim().min(2, "District is required").max(100),
  municipality: z.string().trim().min(2, "Municipality is required").max(120),
  wardNumber: z.string().trim().max(20).optional().nullable(),
  streetAddress: z.string().trim().min(3, "Street address is required").max(255),
  landmark: z.string().trim().max(255).optional().nullable(),
  deliveryNotes: z.string().trim().max(1000).optional().nullable(),
  isDefault: z.boolean().optional()
});

export const profileSchema = z.object({
  displayName: z.string().trim().min(2).max(120).optional().nullable(),
  email: z.string().trim().email("Enter a valid email").max(255).optional().nullable()
});

export const cartAddSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(20)
});

export const cartUpdateSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(20)
});

const couponCode = z.string().trim().min(2).max(60).optional().nullable();

export const checkoutQuoteSchema = z.object({
  addressId: z.string().uuid().optional().nullable(),
  deliveryZoneId: z.string().uuid().optional().nullable(),
  couponCode,
  paymentMethod: z.enum(["cod", "esewa", "khalti"]).default("cod")
});

export const placeOrderSchema = checkoutQuoteSchema.extend({
  customerNote: z.string().trim().max(1000).optional().nullable(),
  expectedGrandTotalPaisa: z.coerce.number().int().min(0).optional(),
  termsAccepted: z.literal(true)
});

export const cancelOrderSchema = z.object({
  reason: z.string().trim().min(3).max(500)
});

export const confirmCodSchema = z.object({ confirmation: z.literal(true) });

export const returnCreateSchema = z.object({
  type: z.enum(["return", "size_exchange"]),
  reason: z.string().trim().min(5).max(1000),
  items: z
    .array(
      z.object({
        orderItemId: z.string().uuid(),
        quantity: z.coerce.number().int().min(1),
        requestedVariantId: z.string().uuid().optional().nullable()
      })
    )
    .min(1)
});

export const reviewSchema = z.object({
  orderItemId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(160).optional().nullable(),
  body: z.string().trim().max(2000).optional().nullable()
});

export const complaintSchema = z.object({
  orderNumber: z.string().trim().max(40).optional().nullable(),
  contactPhone: phoneSchema,
  subject: z.string().trim().min(3).max(180),
  message: z.string().trim().min(10).max(4000)
});

export const productSchema = z.object({
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(200).regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and dashes"),
  shortDescription: z.string().trim().max(500).optional().nullable(),
  description: z.string().trim().max(8000).optional().nullable(),
  brandLabel: z.string().trim().max(120).optional().nullable(),
  fabricDetails: z.string().trim().max(4000).optional().nullable(),
  fitDescription: z.string().trim().max(2000).optional().nullable(),
  careInstructions: z.string().trim().max(2000).optional().nullable(),
  measurementGuide: z.string().trim().max(4000).optional().nullable(),
  manufacturer: z.string().trim().max(180).optional().nullable(),
  countryOfOrigin: z.string().trim().max(100).optional().nullable(),
  warrantyDetails: z.string().trim().max(2000).optional().nullable(),
  basePricePaisa: z.coerce.number().int().min(0),
  compareAtPaisa: z.coerce.number().int().min(0).optional().nullable(),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
  categoryIds: z.array(z.string().uuid()).default([]),
  audienceCodes: z.array(z.string()).default([])
});

export const variantSchema = z.object({
  sku: z.string().trim().min(2).max(80),
  sizeCode: z.string().trim().optional().nullable(),
  colorCode: z.string().trim().optional().nullable(),
  materialCode: z.string().trim().optional().nullable(),
  priceOverridePaisa: z.coerce.number().int().min(0).optional().nullable(),
  initialStock: z.coerce.number().int().min(0).default(0)
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  description: z.string().trim().max(1000).optional().nullable(),
  parentId: z.string().uuid().optional().nullable(),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true)
});

export const couponSchema = z.object({
  code: z.string().trim().min(2).max(60).transform((value) => value.toUpperCase()),
  description: z.string().trim().max(500).optional().nullable(),
  discountType: z.enum(["fixed", "percentage"]),
  discountValue: z.coerce.number().int().min(1),
  maxDiscountPaisa: z.coerce.number().int().min(0).optional().nullable(),
  minimumOrderPaisa: z.coerce.number().int().min(0).default(0),
  usageLimitTotal: z.coerce.number().int().min(1).optional().nullable(),
  usageLimitUser: z.coerce.number().int().min(1).optional().nullable(),
  startsAt: z.string().datetime().optional().nullable(),
  endsAt: z.string().datetime().optional().nullable(),
  isActive: z.boolean().default(true)
});

export const couponUpdateSchema = z.object({
  code: z.string().trim().min(2).max(60).transform((value) => value.toUpperCase()).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  discountType: z.enum(["fixed", "percentage"]).optional(),
  discountValue: z.coerce.number().int().min(1).optional(),
  maxDiscountPaisa: z.coerce.number().int().min(0).optional().nullable(),
  minimumOrderPaisa: z.coerce.number().int().min(0).optional(),
  usageLimitTotal: z.coerce.number().int().min(1).optional().nullable(),
  usageLimitUser: z.coerce.number().int().min(1).optional().nullable(),
  startsAt: z.string().datetime().optional().nullable(),
  endsAt: z.string().datetime().optional().nullable(),
  isActive: z.boolean().optional()
});

export const staffSchema = z.object({
  phone: phoneSchema,
  displayName: z.string().trim().min(2).max(120),
  roleCodes: z.array(z.string().min(2)).min(1)
});

export const roleSchema = z.object({
  code: z.string().trim().min(2).max(60).regex(/^[a-z0-9._-]+$/),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional().nullable(),
  permissions: z.array(z.string()).default([])
});

export const inventoryAdjustmentSchema = z.object({
  quantityDelta: z.coerce.number().int().refine((value) => value !== 0, "Quantity change cannot be zero"),
  reason: z.string().trim().min(3).max(500),
  reference: z.string().trim().max(120).optional().nullable()
});

export const shipmentCreateSchema = z.object({
  courierId: z.string().uuid(),
  trackingNumber: z.string().trim().max(180).optional().nullable(),
  shippingFeePaisa: z.coerce.number().int().min(0).default(0),
  codAmountPaisa: z.coerce.number().int().min(0).default(0)
});

export const shipmentEventSchema = z.object({
  eventCode: z.string().trim().min(2).max(80),
  description: z.string().trim().max(1000).optional().nullable(),
  locationText: z.string().trim().max(255).optional().nullable(),
  occurredAt: z.string().datetime().optional()
});

export const deliveryAttemptSchema = z.object({
  outcome: z.enum(["delivered", "failed", "rescheduled"]),
  failureReason: z.string().trim().max(1000).optional().nullable()
});

export const refundSchema = z.object({
  amountPaisa: z.coerce.number().int().min(1),
  reason: z.string().trim().min(3).max(500),
  method: z.enum(["original_payment", "bank_transfer", "manual"]).optional(),
  bankReference: z.string().trim().max(180).optional().nullable(),
  returnRequestId: z.string().uuid().optional().nullable()
});

export const returnInspectionSchema = z.object({
  items: z.array(
    z.object({
      returnItemId: z.coerce.number().int().min(1),
      inspectionResult: z.enum(["resellable", "damaged", "defective", "unknown"]),
      restockQuantity: z.coerce.number().int().min(0),
      adminNote: z.string().trim().max(500).optional().nullable()
    })
  )
});

export const settingsSchema = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]));

export const complaintResolveSchema = z.object({
  resolutionNote: z.string().trim().min(3).max(2000)
});
