import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { formatPaisa } from "@/lib/money";
import { errors } from "@/lib/errors";

const productInclude = {
  images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
  variants: {
    where: { isActive: true },
    include: {
      size: true,
      color: true,
      material: true,
      inventory: true
    },
    orderBy: { id: "asc" }
  },
  categories: { include: { category: true } },
  audiences: { include: { audience: true } }
} satisfies Prisma.ProductInclude;

type ProductWithRelations = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

export function variantAvailable(variant: ProductWithRelations["variants"][number]): number {
  if (!variant.inventory) return 0;
  return Math.max(0, variant.inventory.onHandQty - variant.inventory.reservedQty);
}

export function priceOf(product: ProductWithRelations, variant?: ProductWithRelations["variants"][number]) {
  return Number(variant?.priceOverridePaisa ?? product.basePricePaisa);
}

export function productImageUrl(image: { imageUrl: string | null; storageKey: string }): string {
  return image.imageUrl ?? `/images/${image.storageKey}`;
}

export function productCard(product: ProductWithRelations) {
  const prices = product.variants.map((variant) => priceOf(product, variant));
  const price = prices.length ? Math.min(...prices) : priceOf(product);
  const available = product.variants.some((variant) => variantAvailable(variant) > 0);
  return {
    id: product.publicId,
    slug: product.slug,
    name: product.name,
    shortDescription: product.shortDescription,
    price: { amountPaisa: price, currency: product.currency, formatted: formatPaisa(price) },
    compareAt: product.compareAtPaisa
      ? {
          amountPaisa: Number(product.compareAtPaisa),
          currency: product.currency,
          formatted: formatPaisa(product.compareAtPaisa)
        }
      : null,
    image: product.images[0] ? productImageUrl(product.images[0]) : null,
    // Second photo, shown on hover and focus in the grid.
    hoverImage: product.images[1] ? productImageUrl(product.images[1]) : null,
    altText: product.images[0]?.altText ?? product.name,
    categories: product.categories.map(({ category }) => ({
      id: category.publicId,
      name: category.name,
      slug: category.slug
    })),
    audiences: product.audiences.map(({ audience }) => audience.name),
    inStock: available
  };
}

export function productDetail(product: ProductWithRelations) {
  return {
    ...productCard(product),
    description: product.description,
    details: {
      fabric: product.fabricDetails,
      fit: product.fitDescription,
      careInstructions: product.careInstructions,
      measurements: product.measurementGuide,
      manufacturer: product.manufacturer,
      countryOfOrigin: product.countryOfOrigin,
      warranty: product.warrantyDetails
    },
    images: product.images.map((image) => ({
      id: image.publicId,
      url: productImageUrl(image),
      altText: image.altText,
      sortOrder: image.sortOrder
    })),
    variants: product.variants.map((variant) => ({
      id: variant.publicId,
      sku: variant.sku,
      options: {
        size: variant.size?.label ?? null,
        sizeCode: variant.size?.code ?? null,
        color: variant.color?.name ?? null,
        colorCode: variant.color?.code ?? null,
        colorHex: variant.color?.hexValue ?? null,
        material: variant.material?.name ?? null,
        materialCode: variant.material?.code ?? null
      },
      price: {
        amountPaisa: priceOf(product, variant),
        currency: product.currency,
        formatted: formatPaisa(priceOf(product, variant))
      },
      availability: variantAvailable(variant) > 0 ? "in_stock" : "out_of_stock",
      purchasable: variantAvailable(variant) > 0
    }))
  };
}

export type CatalogQuery = {
  category?: string;
  audience?: string;
  size?: string;
  color?: string;
  material?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sale?: boolean;
  sort?: string;
  q?: string;
};

export async function listProducts(query: CatalogQuery, page = 1, limit = 24) {
  const where: Prisma.ProductWhereInput = {
    status: "active",
    publishedAt: { not: null },
    ...(query.category ? { categories: { some: { category: { slug: query.category } } } } : {}),
    ...(query.audience
      ? { audiences: { some: { audience: { code: query.audience } } } }
      : {}),
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: "insensitive" } },
            { shortDescription: { contains: query.q, mode: "insensitive" } },
            { description: { contains: query.q, mode: "insensitive" } }
          ]
        }
      : {}),
    ...(query.size || query.color || query.material
      ? {
          variants: {
            some: {
              isActive: true,
              ...(query.size ? { size: { code: query.size } } : {}),
              ...(query.color ? { color: { code: query.color } } : {}),
              ...(query.material ? { material: { code: query.material } } : {})
            }
          }
        }
      : {}),
    ...(query.minPrice !== undefined || query.maxPrice !== undefined
      ? {
          basePricePaisa: {
            ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
            ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {})
          }
        }
      : {}),
    ...(query.sale ? { compareAtPaisa: { not: null } } : {})
  };

  if (query.inStock) {
    // "In stock" means on-hand minus reserved is positive. Prisma cannot
    // compare two columns, so collect the ids that actually have available
    // units; this keeps pagination totals correct as well.
    const available = await prisma.$queryRaw<{ id: bigint }[]>`
      SELECT DISTINCT p.id
        FROM products p
        JOIN product_variants v ON v.product_id = p.id AND v.is_active = true
        JOIN inventory i ON i.variant_id = v.id
       WHERE i.on_hand_qty - i.reserved_qty > 0
    `;
    where.id = { in: available.map((row) => row.id) };
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    query.sort === "price_asc"
      ? { basePricePaisa: "asc" }
      : query.sort === "price_desc"
        ? { basePricePaisa: "desc" }
        : query.sort === "popular"
          ? { orderItems: { _count: "desc" } }
          : { publishedAt: "desc" };

  const [total, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: productInclude,
      orderBy,
      skip: (page - 1) * limit,
      take: limit
    })
  ]);

  return { total, products: rows.map(productCard) };
}

export async function getProductBySlug(slug: string) {
  const product = await prisma.product.findFirst({
    where: { slug, status: "active", publishedAt: { not: null } },
    include: productInclude
  });
  if (!product) throw errors.notFound("Product not found");
  return productDetail(product);
}

export async function getProductForAdmin(publicId: string) {
  const product = await prisma.product.findUnique({
    where: { publicId },
    include: productInclude
  });
  if (!product) throw errors.notFound("Product not found");
  return product;
}

export async function listCategories() {
  const rows = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { publicId: true, name: true, slug: true, description: true }
  });
  return rows.map(({ publicId, ...category }) => ({ ...category, id: publicId }));
}

export async function listAudiences() {
  return prisma.audienceSegment.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { code: true, name: true }
  });
}

export async function listFilters() {
  const [categories, audiences, sizes, colors, materials] = await Promise.all([
    listCategories(),
    listAudiences(),
    prisma.sizeOption.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.colorOption.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.materialOption.findMany({ where: { isActive: true }, orderBy: { name: "asc" } })
  ]);
  return { categories, audiences, sizes, colors, materials };
}

export function reviewDto(review: {
  publicId: string;
  rating: number;
  title: string | null;
  body: string | null;
  createdAt: Date;
  user: { displayName: string | null };
}) {
  return {
    id: review.publicId,
    rating: review.rating,
    title: review.title,
    body: review.body,
    createdAt: review.createdAt,
    verifiedPurchase: true,
    author: review.user.displayName ?? "Verified customer"
  };
}

export async function listPublishedReviews(productPublicId: string) {
  return prisma.review.findMany({
    where: {
      status: "published",
      product: { publicId: productPublicId, status: "active" }
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { user: { select: { displayName: true } } }
  });
}

export async function listPublishedReviewsForSlug(slug: string, page = 1, limit = 20) {
  const product = await prisma.product.findFirst({
    where: { slug, status: "active", publishedAt: { not: null } },
    select: { publicId: true }
  });
  if (!product) throw errors.notFound("Product not found");
  const where = {
    status: "published" as const,
    product: { publicId: product.publicId, status: "active" as const }
  };
  const [total, reviews] = await Promise.all([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: { user: { select: { displayName: true } } }
    })
  ]);
  return { total, reviews };
}
