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
    hoverImage?: string | null;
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
          <div className="flex h-full items-center justify-center px-4 text-center text-[13px] text-muted">
            Photography coming soon
          </div>
        )}

        {product.hoverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.hoverImage}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100"
          />
        ) : null}

        {discount > 0 ? (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-highlight px-2.5 py-1 text-[12px] font-semibold text-[#1b1530]">
            {discount}% off
          </span>
        ) : null}

        {!product.inStock ? (
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-raised px-2.5 py-1 text-[12px] font-semibold text-ink">
            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="8" cy="8" r="6.2" />
              <path d="m4.4 11.6 7.2-7.2" />
            </svg>
            Sold out
          </span>
        ) : null}
      </div>

      <div className="mt-2.5">
        <p className="product-name text-[14px] leading-5 text-ink">{product.name}</p>
        <div className="mt-1 flex flex-col gap-0.5 text-[14px] tabular-nums sm:flex-row sm:items-baseline sm:gap-2">
          <p className={discount > 0 ? "font-semibold text-action" : "font-semibold text-ink"}>
            {product.price.formatted}
          </p>
          {product.compareAt ? (
            <p className="text-[12.5px] text-muted line-through">{product.compareAt.formatted}</p>
          ) : null}
        </div>
        <p className="mt-0.5 text-[12.5px] text-muted">
          {product.categories[0]?.name ?? "AARAM"}
        </p>
      </div>
    </Link>
  );
}
