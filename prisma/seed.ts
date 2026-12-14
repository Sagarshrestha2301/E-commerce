import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { PERMISSIONS, STAFF_DEFAULT_PERMISSIONS } from "../src/lib/permissions";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/ecommerce"
});
const prisma = new PrismaClient({ adapter });

const permissionDescriptions: Record<string, string> = {
  "dashboard.read": "View the admin dashboard",
  "products.read": "View products",
  "products.write": "Create and edit products",
  "categories.manage": "Manage categories and audiences",
  "inventory.read": "View inventory",
  "inventory.adjust": "Adjust stock quantities",
  "orders.read": "View orders",
  "orders.manage": "Process and update orders",
  "payments.read": "View payments",
  "payments.refund": "Issue refunds",
  "shipments.read": "View shipments",
  "shipments.manage": "Book and hand over shipments",
  "returns.read": "View returns",
  "returns.manage": "Process returns and exchanges",
  "customers.read": "View customers",
  "customers.manage": "Manage customer support actions",
  "promotions.manage": "Manage coupons and promotions",
  "reviews.manage": "Moderate reviews",
  "complaints.manage": "Handle complaints",
  "staff.manage": "Manage staff and roles",
  "reports.read": "View reports",
  "settings.manage": "Manage store settings",
  "audit.read": "View audit logs"
};

async function seedAccess() {
  for (const code of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code },
      create: { code, description: permissionDescriptions[code] },
      update: { description: permissionDescriptions[code] }
    });
  }
  const owner = await prisma.role.upsert({
    where: { code: "owner" },
    create: { code: "owner", name: "Owner", description: "Full store access", isSystem: true },
    update: {}
  });
  const staff = await prisma.role.upsert({
    where: { code: "staff" },
    create: { code: "staff", name: "Staff", description: "Operational access", isSystem: true },
    update: {}
  });
  await prisma.role.upsert({
    where: { code: "customer" },
    create: { code: "customer", name: "Customer", description: "Storefront customer", isSystem: true },
    update: {}
  });

  const allPermissions = await prisma.permission.findMany();
  await prisma.rolePermission.deleteMany({ where: { roleId: owner.id } });
  await prisma.rolePermission.createMany({
    data: allPermissions.map((permission) => ({ roleId: owner.id, permissionId: permission.id }))
  });
  await prisma.rolePermission.deleteMany({ where: { roleId: staff.id } });
  const staffPermissions = allPermissions.filter((permission) =>
    STAFF_DEFAULT_PERMISSIONS.includes(permission.code as never)
  );
  await prisma.rolePermission.createMany({
    data: staffPermissions.map((permission) => ({ roleId: staff.id, permissionId: permission.id }))
  });

  const ownerUser = await prisma.user.upsert({
    where: { phone: "+9779800000001" },
    create: { phone: "+9779800000001", displayName: "Store Owner", email: "owner@example.com" },
    update: { isActive: true }
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: ownerUser.id, roleId: owner.id } },
    create: { userId: ownerUser.id, roleId: owner.id },
    update: {}
  });

  const staffUser = await prisma.user.upsert({
    where: { phone: "+9779800000002" },
    create: { phone: "+9779800000002", displayName: "Store Staff", email: "staff@example.com" },
    update: { isActive: true }
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: staffUser.id, roleId: staff.id } },
    create: { userId: staffUser.id, roleId: staff.id },
    update: {}
  });

  const customer = await prisma.user.upsert({
    where: { phone: "+9779811111111" },
    create: {
      phone: "+9779811111111",
      displayName: "Aashna Shrestha",
      email: "aashna@example.com"
    },
    update: {}
  });
  const customerRole = await prisma.role.findUnique({ where: { code: "customer" } });
  if (customerRole) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: customer.id, roleId: customerRole.id } },
      create: { userId: customer.id, roleId: customerRole.id },
      update: {}
    });
  }
  return customer;
}

async function seedCatalog() {
  const categories = [
    { name: "Tops", slug: "tops", description: "Shirts, tees and blouses", sortOrder: 1 },
    { name: "Bottoms", slug: "bottoms", description: "Trousers and skirts", sortOrder: 2 },
    { name: "Dresses", slug: "dresses", description: "Everyday and occasion dresses", sortOrder: 3 },
    { name: "Traditional", slug: "traditional", description: "Handwoven and heritage pieces", sortOrder: 4 },
    { name: "Outerwear", slug: "outerwear", description: "Coats and layering", sortOrder: 5 },
    { name: "Sportswear", slug: "sportswear", description: "Everyday activewear and layers", sortOrder: 6 }
  ];
  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      create: category,
      update: { name: category.name, description: category.description }
    });
  }

  const audiences = [
    { code: "women", name: "Women" },
    { code: "men", name: "Men" },
    { code: "unisex", name: "Unisex" }
  ];
  for (const audience of audiences) {
    await prisma.audienceSegment.upsert({
      where: { code: audience.code },
      create: audience,
      update: { name: audience.name }
    });
  }

  const sizes = [
    { code: "xs", label: "XS", sortOrder: 1 },
    { code: "s", label: "S", sortOrder: 2 },
    { code: "m", label: "M", sortOrder: 3 },
    { code: "l", label: "L", sortOrder: 4 },
    { code: "xl", label: "XL", sortOrder: 5 },
    { code: "xxl", label: "XXL", sortOrder: 6 }
  ];
  for (const size of sizes) {
    await prisma.sizeOption.upsert({ where: { code: size.code }, create: size, update: size });
  }
  const colors = [
    { code: "ivory", name: "Ivory", hexValue: "#f1eadf", sortOrder: 1 },
    { code: "black", name: "Black", hexValue: "#1c1a18", sortOrder: 2 },
    { code: "espresso", name: "Espresso", hexValue: "#4a3428", sortOrder: 3 },
    { code: "terracotta", name: "Terracotta", hexValue: "#a85b42", sortOrder: 4 },
    { code: "sand", name: "Sand", hexValue: "#cdbba3", sortOrder: 5 },
    { code: "charcoal", name: "Charcoal", hexValue: "#3a3a38", sortOrder: 6 },
    { code: "olive", name: "Olive", hexValue: "#6b6a45", sortOrder: 7 }
  ];
  for (const color of colors) {
    await prisma.colorOption.upsert({ where: { code: color.code }, create: color, update: color });
  }
  const materials = [
    { code: "cotton", name: "Cotton" },
    { code: "linen", name: "Linen" },
    { code: "wool", name: "Wool" },
    { code: "silk-blend", name: "Silk blend" }
  ];
  for (const material of materials) {
    await prisma.materialOption.upsert({
      where: { code: material.code },
      create: material,
      update: material
    });
  }

  const zones = [
    {
      code: "kathmandu-valley",
      name: "Kathmandu Valley",
      province: "Bagmati",
      district: "Kathmandu",
      deliveryFeePaisa: 10000,
      estimatedMinDays: 1,
      estimatedMaxDays: 2
    },
    {
      code: "lalitpur",
      name: "Lalitpur",
      province: "Bagmati",
      district: "Lalitpur",
      deliveryFeePaisa: 10000,
      estimatedMinDays: 1,
      estimatedMaxDays: 2
    },
    {
      code: "bhaktapur",
      name: "Bhaktapur",
      province: "Bagmati",
      district: "Bhaktapur",
      deliveryFeePaisa: 10000,
      estimatedMinDays: 1,
      estimatedMaxDays: 2
    },
    {
      code: "pokhara",
      name: "Pokhara",
      province: "Gandaki",
      district: "Kaski",
      deliveryFeePaisa: 20000,
      estimatedMinDays: 2,
      estimatedMaxDays: 4
    },
    {
      code: "rest-of-nepal",
      name: "Rest of Nepal",
      deliveryFeePaisa: 25000,
      estimatedMinDays: 3,
      estimatedMaxDays: 7
    }
  ];
  for (const zone of zones) {
    await prisma.deliveryZone.upsert({
      where: { code: zone.code },
      create: zone,
      update: zone
    });
  }

  for (const courier of [
    { code: "pathao", name: "Pathao" },
    { code: "nepal-can-move", name: "Nepal Can Move" }
  ]) {
    await prisma.courier.upsert({ where: { code: courier.code }, create: courier, update: {} });
  }

  const products = [
    {
      slug: "ivory-linen-shirt",
      name: "Ivory Linen Shirt",
      shortDescription: "A relaxed linen shirt with a soft, lived-in finish.",
      description:
        "Cut from breathable European linen, this shirt is designed for warm days and unhurried evenings. A clean placket, dropped shoulder and gently curved hem keep the silhouette easy.",
      fabricDetails: "100% linen. Midweight, breathable weave.",
      fitDescription: "Relaxed fit. Size down for a closer fit.",
      careInstructions: "Cold machine wash. Line dry. Warm iron.",
      measurementGuide: "Model is 5'7\" and wears size S.",
      manufacturer: "AARAM Studio, Kathmandu",
      countryOfOrigin: "Nepal",
      basePricePaisa: 450000,
      compareAtPaisa: 520000,
      category: "tops",
      audiences: ["women", "unisex"],
      images: [
        { file: "ivory-linen-shirt-1.jpg", alt: "Ivory linen shirt worn open, full length" },
        { file: "ivory-linen-shirt-2.jpg", alt: "Ivory linen shirt, front view in daylight" },
        { file: "ivory-linen-shirt-3.jpg", alt: "Ivory linen shirt against a plain wall" }
      ],
      variants: [
        { sku: "LINEN-IVORY-S", size: "s", color: "ivory", material: "linen", stock: 14 },
        { sku: "LINEN-IVORY-M", size: "m", color: "ivory", material: "linen", stock: 18 },
        { sku: "LINEN-IVORY-L", size: "l", color: "ivory", material: "linen", stock: 9 },
        { sku: "LINEN-BLACK-M", size: "m", color: "black", material: "linen", stock: 7 }
      ]
    },
    {
      slug: "espresso-wool-coat",
      name: "Espresso Wool Coat",
      shortDescription: "A longline wool coat in a deep espresso tone.",
      description:
        "An investment layer tailored with a softly structured shoulder, concealed closure and generous pockets. Fully lined for warmth without weight.",
      fabricDetails: "80% wool, 20% recycled poly. Fully lined.",
      fitDescription: "Oversized fit. Falls below the knee.",
      careInstructions: "Dry clean only.",
      measurementGuide: "Model is 5'8\" and wears size M.",
      manufacturer: "AARAM Atelier",
      countryOfOrigin: "Nepal",
      basePricePaisa: 1850000,
      compareAtPaisa: null,
      category: "outerwear",
      audiences: ["women"],
      images: [
        { file: "espresso-wool-coat-1.jpg", alt: "Espresso wool coat belted, full length" },
        { file: "espresso-wool-coat-2.jpg", alt: "Espresso wool coat with a notched lapel" },
        { file: "espresso-wool-coat-3.jpg", alt: "Espresso wool coat worn on a city street" }
      ],
      variants: [
        { sku: "COAT-ESP-S", size: "s", color: "espresso", material: "wool", stock: 5 },
        { sku: "COAT-ESP-M", size: "m", color: "espresso", material: "wool", stock: 8 },
        { sku: "COAT-ESP-L", size: "l", color: "espresso", material: "wool", stock: 4 }
      ]
    },
    {
      slug: "charcoal-relaxed-tee",
      name: "Charcoal Relaxed Tee",
      shortDescription: "A heavyweight cotton tee with an easy drape.",
      description:
        "The everyday tee, refined. Heavyweight combed cotton, a slightly boxy body and a ribbed neckline that holds its shape.",
      fabricDetails: "240gsm combed cotton.",
      fitDescription: "Relaxed, boxy fit.",
      careInstructions: "Machine wash cold with like colours.",
      measurementGuide: "Model is 6'0\" and wears size M.",
      manufacturer: "AARAM Studio",
      countryOfOrigin: "Nepal",
      basePricePaisa: 220000,
      compareAtPaisa: 260000,
      category: "tops",
      audiences: ["men", "unisex"],
      images: [
        { file: "charcoal-relaxed-tee-1.jpg", alt: "Charcoal relaxed tee, front view" },
        { file: "charcoal-relaxed-tee-2.jpg", alt: "Charcoal relaxed tee worn with denim" },
        { file: "charcoal-relaxed-tee-3.jpg", alt: "Charcoal relaxed tee in daylight" }
      ],
      variants: [
        { sku: "TEE-CHAR-S", size: "s", color: "charcoal", material: "cotton", stock: 22 },
        { sku: "TEE-CHAR-M", size: "m", color: "charcoal", material: "cotton", stock: 30 },
        { sku: "TEE-CHAR-L", size: "l", color: "charcoal", material: "cotton", stock: 24 },
        { sku: "TEE-CHAR-XL", size: "xl", color: "charcoal", material: "cotton", stock: 12 }
      ]
    },
    {
      slug: "handwoven-heritage-kurta",
      name: "Handwoven Heritage Kurta",
      shortDescription: "A handwoven cotton kurta with a quiet, modern line.",
      description:
        "Woven on traditional looms in the Kathmandu Valley, this kurta pairs a straight cut with a hand-finished placket. Each piece carries small variations that make it unique.",
      fabricDetails: "Handwoven cotton. Natural dyes.",
      fitDescription: "Straight fit. Falls to mid-thigh.",
      careInstructions: "Hand wash separately. Dry in shade.",
      measurementGuide: "Model is 5'9\" and wears size M.",
      manufacturer: "Bhaktapur Weavers Collective",
      countryOfOrigin: "Nepal",
      basePricePaisa: 780000,
      compareAtPaisa: null,
      category: "traditional",
      audiences: ["men", "women", "unisex"],
      images: [
        { file: "handwoven-heritage-kurta-1.jpg", alt: "Cream handwoven kurta, full length" },
        { file: "handwoven-heritage-kurta-2.jpg", alt: "Cream handwoven kurta worn outdoors" },
        { file: "handwoven-heritage-kurta-3.jpg", alt: "Cream handwoven kurta by a railing" }
      ],
      variants: [
        { sku: "KURTA-SAND-S", size: "s", color: "sand", material: "cotton", stock: 10 },
        { sku: "KURTA-SAND-M", size: "m", color: "sand", material: "cotton", stock: 12 },
        { sku: "KURTA-SAND-L", size: "l", color: "sand", material: "cotton", stock: 8 }
      ]
    },
    {
      slug: "terracotta-pleated-dress",
      name: "Terracotta Pleated Dress",
      shortDescription: "Fluid pleats in a warm terracotta shade.",
      description:
        "A midi dress with fine sunray pleats, a soft self-tie waist and a flattering V neckline. Designed to move.",
      fabricDetails: "Recycled polyester crepe.",
      fitDescription: "Regular fit with a relaxed skirt.",
      careInstructions: "Cool hand wash. Do not tumble dry.",
      measurementGuide: "Model is 5'7\" and wears size S.",
      basePricePaisa: 920000,
      compareAtPaisa: 1080000,
      category: "dresses",
      audiences: ["women"],
      images: [
        { file: "terracotta-pleated-dress-1.jpg", alt: "Terracotta dress, studio front view" },
        { file: "terracotta-pleated-dress-2.jpg", alt: "Terracotta dress with a tie waist, detail" },
        { file: "terracotta-pleated-dress-3.jpg", alt: "Terracotta dress worn on the beach" }
      ],
      variants: [
        { sku: "DRESS-TER-S", size: "s", color: "terracotta", material: "silk-blend", stock: 6 },
        { sku: "DRESS-TER-M", size: "m", color: "terracotta", material: "silk-blend", stock: 9 },
        { sku: "DRESS-TER-L", size: "l", color: "terracotta", material: "silk-blend", stock: 5 }
      ]
    },
    {
      slug: "sand-tailored-trousers",
      name: "Sand Tailored Trousers",
      shortDescription: "High-waisted trousers with a clean, fluid leg.",
      description:
        "A tailored trouser softened for everyday wear. Front pleats, a hidden hook closure and a wide, straight leg.",
      fabricDetails: "Cotton-linen twill.",
      fitDescription: "High waist, straight leg.",
      careInstructions: "Machine wash cold. Warm iron.",
      measurementGuide: "Model is 5'8\" and wears size S.",
      basePricePaisa: 390000,
      compareAtPaisa: null,
      category: "bottoms",
      audiences: ["women", "unisex"],
      images: [
        { file: "sand-tailored-trousers-1.jpg", alt: "Sand wide-leg trousers, back view" },
        { file: "sand-tailored-trousers-2.jpg", alt: "Sand wide-leg trousers with a matching jacket" },
        { file: "sand-tailored-trousers-3.jpg", alt: "Sand wide-leg trousers, side view" }
      ],
      variants: [
        { sku: "TROUSER-SAND-S", size: "s", color: "sand", material: "cotton", stock: 11 },
        { sku: "TROUSER-SAND-M", size: "m", color: "sand", material: "cotton", stock: 15 },
        { sku: "TROUSER-SAND-L", size: "l", color: "sand", material: "cotton", stock: 7 }
      ]
    }
  ];

  for (const product of products) {
    const category = await prisma.category.findUnique({ where: { slug: product.category } });
    const productRow = await prisma.product.upsert({
      where: { slug: product.slug },
      create: {
        name: product.name,
        slug: product.slug,
        shortDescription: product.shortDescription,
        description: product.description,
        brandLabel: "AARAM",
        fabricDetails: product.fabricDetails,
        fitDescription: product.fitDescription,
        careInstructions: product.careInstructions,
        measurementGuide: product.measurementGuide,
        manufacturer: product.manufacturer,
        countryOfOrigin: product.countryOfOrigin,
        basePricePaisa: BigInt(product.basePricePaisa),
        compareAtPaisa: product.compareAtPaisa ? BigInt(product.compareAtPaisa) : null,
        status: "active",
        publishedAt: new Date(),
        categories: category ? { create: { categoryId: category.id, isPrimary: true } } : undefined,
        audiences: {
          create: (
            await prisma.audienceSegment.findMany({
              where: { code: { in: product.audiences } }
            })
          ).map((audience) => ({ audienceId: audience.id }))
        }
      },
      update: {
        name: product.name,
        status: "active"
      }
    });

    // Each product carries a small gallery. Rows for files that are no longer
    // listed are removed, so a re-seed never leaves a stale image behind.
    const imageKeys = product.images.map((image) => `products/${image.file}`);
    await prisma.productImage.deleteMany({
      where: { productId: productRow.id, storageKey: { notIn: imageKeys } }
    });
    for (const [index, image] of product.images.entries()) {
      const storageKey = `products/${image.file}`;
      await prisma.productImage.upsert({
        where: { storageKey },
        create: {
          productId: productRow.id,
          storageKey,
          imageUrl: `/images/products/${image.file}`,
          altText: image.alt,
          isPrimary: index === 0,
          sortOrder: index + 1
        },
        update: {
          productId: productRow.id,
          altText: image.alt,
          isPrimary: index === 0,
          sortOrder: index + 1
        }
      });
    }

    for (const variant of product.variants) {
      const [size, color, material] = await Promise.all([
        prisma.sizeOption.findUnique({ where: { code: variant.size } }),
        prisma.colorOption.findUnique({ where: { code: variant.color } }),
        prisma.materialOption.findUnique({ where: { code: variant.material } })
      ]);
      const variantRow = await prisma.productVariant.upsert({
        where: { sku: variant.sku },
        create: {
          productId: productRow.id,
          sku: variant.sku,
          sizeOptionId: size?.id ?? null,
          colorOptionId: color?.id ?? null,
          materialOptionId: material?.id ?? null
        },
        update: {
          isActive: true
        }
      });
      await prisma.inventory.upsert({
        where: { variantId: variantRow.id },
        create: { variantId: variantRow.id, onHandQty: variant.stock },
        update: {}
      });
    }
  }
  return products;
}

async function seedSettingsAndPromotions() {
  const settings: Record<string, unknown> = {
    "store.name": "AARAM",
    "store.contactPhone": "+9779800000001",
    "store.contactEmail": "hello@aaram.example",
    "store.supportAddress": "Jhamsikhel, Lalitpur, Nepal",
    "orders.onlineReservationMinutes": 60,
    "orders.codConfirmationHours": 24,
    "orders.exchangeWindowDays": 3
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.storeSetting.upsert({
      where: { key },
      create: { key, value: value as never },
      update: { value: value as never }
    });
  }

  await prisma.coupon.upsert({
    where: { code: "WELCOME10" },
    create: {
      code: "WELCOME10",
      description: "10% off your first order",
      discountType: "percentage",
      discountValue: 10n,
      maxDiscountPaisa: 100000n,
      minimumOrderPaisa: 0n,
      usageLimitUser: 1,
      isActive: true
    },
    update: { isActive: true }
  });
  await prisma.coupon.upsert({
    where: { code: "STUDENT500" },
    create: {
      code: "STUDENT500",
      description: "NPR 500 off orders above NPR 3,000",
      discountType: "fixed",
      discountValue: 50000n,
      minimumOrderPaisa: 300000n,
      usageLimitTotal: 100,
      isActive: true
    },
    update: { isActive: true }
  });
}

async function seedDemoOrders(customer: { id: bigint }) {
  const existing = await prisma.order.count();
  if (existing > 0) return;

  const address = {
    recipientName: "Aashna Shrestha",
    phone: "+9779811111111",
    province: "Bagmati",
    district: "Lalitpur",
    municipality: "Lalitpur Metropolitan City",
    wardNumber: "3",
    streetAddress: "Jhamsikhel, House 12",
    landmark: "Near Bota Momo",
    deliveryNotes: "Call before arriving"
  };

  const shirt = await prisma.productVariant.findUnique({
    where: { sku: "LINEN-IVORY-M" },
    include: { product: true, size: true, color: true, material: true }
  });
  const tee = await prisma.productVariant.findUnique({
    where: { sku: "TEE-CHAR-M" },
    include: { product: true, size: true, color: true, material: true }
  });
  if (!shirt || !tee) return;

  const delivered = await prisma.order.create({
    data: {
      orderNumber: "ORD-DEMO-1001",
      userId: customer.id,
      status: "delivered",
      subtotalPaisa: 450000n,
      discountPaisa: 0n,
      deliveryFeePaisa: 10000n,
      taxPaisa: 0n,
      grandTotalPaisa: 460000n,
      placedAt: new Date(Date.now() - 12 * 86_400_000),
      confirmedAt: new Date(Date.now() - 11 * 86_400_000),
      courierHandoverAt: new Date(Date.now() - 10 * 86_400_000),
      deliveredAt: new Date(Date.now() - 8 * 86_400_000),
      address: { create: { ...address } },
      items: {
        create: {
          productId: shirt.productId,
          variantId: shirt.id,
          productName: shirt.product.name,
          sku: shirt.sku,
          size: shirt.size?.label ?? null,
          color: shirt.color?.name ?? null,
          material: shirt.material?.name ?? null,
          quantity: 1,
          unitPricePaisa: 450000n,
          lineTotalPaisa: 450000n
        }
      },
      payments: {
        create: {
          method: "cod",
          status: "paid",
          amountPaisa: 460000n,
          paidAt: new Date(Date.now() - 8 * 86_400_000)
        }
      },
      history: {
        create: [
          { toStatus: "pending", source: "customer", reason: "Order placed" },
          { fromStatus: "pending", toStatus: "confirmed", source: "customer", reason: "COD confirmed" },
          { fromStatus: "confirmed", toStatus: "shipped", source: "staff", reason: "Handed to courier" },
          { fromStatus: "shipped", toStatus: "delivered", source: "staff", reason: "Delivered" }
        ]
      }
    }
  });

  await prisma.order.create({
    data: {
      orderNumber: "ORD-DEMO-1002",
      userId: customer.id,
      status: "pending",
      subtotalPaisa: 220000n,
      discountPaisa: 22000n,
      deliveryFeePaisa: 10000n,
      taxPaisa: 0n,
      grandTotalPaisa: 208000n,
      placedAt: new Date(Date.now() - 2 * 3_600_000),
      reservationExpiresAt: new Date(Date.now() + 22 * 3_600_000),
      customerNote: "Please pack carefully",
      address: { create: { ...address } },
      items: {
        create: {
          productId: tee.productId,
          variantId: tee.id,
          productName: tee.product.name,
          sku: tee.sku,
          size: tee.size?.label ?? null,
          color: tee.color?.name ?? null,
          material: tee.material?.name ?? null,
          quantity: 1,
          unitPricePaisa: 220000n,
          lineTotalPaisa: 220000n
        }
      },
      payments: {
        create: { method: "cod", status: "pending", amountPaisa: 208000n }
      },
      history: { create: { toStatus: "pending", source: "customer", reason: "Order placed" } }
    }
  });

  const deliveredItem = await prisma.orderItem.findFirst({
    where: { orderId: delivered.id }
  });
  if (deliveredItem) {
    await prisma.review.upsert({
      where: { userId_orderItemId: { userId: customer.id, orderItemId: deliveredItem.id } },
      create: {
        userId: customer.id,
        productId: deliveredItem.productId!,
        orderItemId: deliveredItem.id,
        rating: 5,
        title: "Beautifully made",
        body: "The linen is soft and the fit is exactly as described. It has become my favourite shirt.",
        status: "published"
      },
      update: { status: "published" }
    });
  }
}

async function main() {
  const customer = await seedAccess();
  await seedCatalog();
  await seedSettingsAndPromotions();
  await seedDemoOrders(customer);
  console.log("Seed complete.");
  console.log("Owner login: +9779800000001 (any OTP shown in development)");
  console.log("Staff login: +9779800000002");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
