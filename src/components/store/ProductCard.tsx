import Link from "next/link";

export function ProductCard({
  product
}: {
  product: {
    slug: string;
    name: string;
    price: { amountPaisa: number; formatted: string };
    compareAt: { amountPaisa: number; formatted: string } | null;
    image: string | null;
    altText: string;
    categories: { name: string; slug: string }[];
    inStock: boolean;
  };
}) {
  const discount = product.compareAt
    ? Math.round(
        ((product.compareAt.amountPaisa - product.price.amountPaisa) /
          product.compareAt.amountPaisa) *
          100
      )
    : 0;

  return (
    <Link
      href={`/product/${product.slug}`}
      className="product-card group block"
      data-sold-out={!product.inStock}
    >
      <div className="image-shell relative aspect-[3/4] overflow-hidden bg-surface">
        {product.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image}
            alt={product.altText}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">
            Photography coming soon
          </div>
        )}

        {discount > 0 ? (
          <span className="absolute right-2 top-2">
            <span className="tag tag-accent block rotate-2 transition-transform duration-300 group-hover:rotate-0">
              −{discount}%
            </span>
          </span>
        ) : null}
        {!product.inStock ? (
          <span className="absolute bottom-2 left-2">
            <span className="tag">Sold out</span>
          </span>
        ) : null}
      </div>

      <div className="mt-3 sm:flex sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <p className="product-name text-[13.5px] leading-5 underline decoration-transparent decoration-1 underline-offset-4 transition-colors group-hover:decoration-ink/40 sm:truncate">
            {product.name}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">
            {product.categories[0]?.name ?? "AARAM"}
          </p>
        </div>
        <div className="mt-1 text-[12.5px] tabular-nums sm:mt-0 sm:shrink-0 sm:text-right">
          <p>{product.price.formatted}</p>
          {product.compareAt ? (
            <p className="mt-0.5 text-[10.5px] text-[var(--muted)] line-through">
              {product.compareAt.formatted}
            </p>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
