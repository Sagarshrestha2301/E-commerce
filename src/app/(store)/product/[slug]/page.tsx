import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/store/AddToCart";
import { ProductCard } from "@/components/store/ProductCard";
import { WhatsAppIcon } from "@/components/store/WhatsAppIcon";
import { getSettings } from "@/lib/settings";
import { whatsappHref } from "@/lib/whatsapp";
import {
  getProductBySlug,
  listProducts,
  listPublishedReviews
} from "@/server/services/catalog";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const product = await getProductBySlug(slug);
    return {
      title: product.name,
      description: product.shortDescription ?? undefined
    };
  } catch {
    return { title: "Product not found" };
  }
}

export default async function ProductPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let product;
  try {
    product = await getProductBySlug(slug);
  } catch {
    notFound();
  }
  const discount = product.compareAt
    ? Math.round(
        ((product.compareAt.amountPaisa - product.price.amountPaisa) /
          product.compareAt.amountPaisa) *
          100
      )
    : 0;
  const settings = await getSettings();
  const contactPhone = String(settings["store.contactPhone"] ?? "+9779800000000");
  const reviews = await listPublishedReviews(product.id);
  const related = product.categories[0]
    ? await listProducts({ category: product.categories[0].slug }, 1, 5)
    : { products: [], total: 0 };

  return (
    <div className="shell pb-24 pt-8 md:pt-10">
      <nav className="mb-8 flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--muted)]">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span className="text-[var(--line-strong)]">/</span>
        <Link href={`/shop/${product.categories[0]?.slug ?? ""}`}>
          {product.categories[0]?.name ?? "Shop"}
        </Link>
        <span className="text-[var(--line-strong)]">/</span>
        <span className="text-[var(--foreground)]">{product.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <div>
          <div className="image-shell relative aspect-[3/4] overflow-hidden border border-line bg-[var(--surface)]">
            {product.images[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={product.images[0].url}
                alt={product.images[0].altText ?? product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-[10px] uppercase tracking-[0.22em] text-[var(--muted)]">
                Photography coming soon
              </div>
            )}
          </div>
          {product.images.length > 1 ? (
            <div className="mt-3 grid grid-cols-4 gap-3">
              {product.images.slice(1).map((image) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={image.id}
                  src={image.url}
                  alt={image.altText ?? product.name}
                  className="aspect-[3/4] w-full object-cover"
                />
              ))}
            </div>
          ) : null}
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <p className="eyebrow">{product.audiences.join(" · ") || "AARAM"}</p>
          <h1 className="mt-4 text-[clamp(2.5rem,4.6vw,4rem)] leading-[1.02]">{product.name}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <p className="text-[1.2rem] tabular-nums">{product.price.formatted}</p>
            {product.compareAt ? (
              <p className="text-sm text-[var(--muted)] line-through">{product.compareAt.formatted}</p>
            ) : null}
            {discount > 0 ? <span className="tag tag-accent">−{discount}%</span> : null}
          </div>
          <p className="mt-1 text-[11.5px] text-[var(--muted)]">
            Price includes applicable taxes
          </p>
          {product.shortDescription ? (
            <p className="mt-5 max-w-lg text-sm leading-7 text-[var(--muted)]">
              {product.shortDescription}
            </p>
          ) : null}

          <AddToCart variants={product.variants} productName={product.name} />

          <a
            href={whatsappHref(
              contactPhone,
              `Hi AARAM, I'd like to order the ${product.name} (${product.price.formatted}). Is it available?`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-2 text-[12px] text-[var(--muted)] underline decoration-line underline-offset-4 transition-colors hover:text-ink"
          >
            <WhatsAppIcon className="h-[15px] w-[15px]" />
            Order this on WhatsApp
          </a>

          <ul className="mt-6 grid grid-cols-3 divide-x divide-line border-y border-line py-3 text-center text-[10.5px] leading-4 text-[var(--muted)]">
            <li className="px-2">Cash on delivery</li>
            <li className="px-2">3-day exchange</li>
            <li className="px-2">Delivery across Nepal</li>
          </ul>

          <div className="mt-8 space-y-3 border-t border-line pt-6 text-sm">
            <details className="group">
              <summary className="flex cursor-pointer items-center justify-between py-3">
                <span className="text-[13px]">Details &amp; fabric</span>
                <span className="text-[var(--muted)] group-open:hidden">+</span>
                <span className="hidden text-[var(--muted)] group-open:inline">−</span>
              </summary>
              <div id="size-guide" className="space-y-2 pb-3 pt-2 text-[13px] leading-6 text-[var(--muted)]">
                {product.description ? <p>{product.description}</p> : null}
                {product.details.fabric ? <p><strong className="font-normal text-[var(--foreground)]">Fabric:</strong> {product.details.fabric}</p> : null}
                {product.details.fit ? <p><strong className="font-normal text-[var(--foreground)]">Fit:</strong> {product.details.fit}</p> : null}
                {product.details.measurements ? <p><strong className="font-normal text-[var(--foreground)]">Measurements:</strong> {product.details.measurements}</p> : null}
                {product.details.careInstructions ? <p><strong className="font-normal text-[var(--foreground)]">Care:</strong> {product.details.careInstructions}</p> : null}
              </div>
            </details>
            <details className="group border-t border-[var(--line)]">
              <summary className="flex cursor-pointer items-center justify-between py-3">
                <span className="text-[13px]">Delivery &amp; returns</span>
                <span className="text-[var(--muted)] group-open:hidden">+</span>
                <span className="hidden text-[var(--muted)] group-open:inline">−</span>
              </summary>
              <div className="space-y-2 pb-3 text-[13px] leading-6 text-[var(--muted)]">
                <p>Kathmandu Valley delivery NPR 100, 1–2 working days. Other serviceable districts from NPR 200–250, 2–7 working days.</p>
                <p>Cash on Delivery, eSewa and Khalti accepted. Delivery is charged by zone at checkout.</p>
                <p>Voluntary size exchange within 3 days of delivery, with free exchange delivery. Statutory remedies for defective or misdescribed goods are unaffected.</p>
                <p><Link href="/policies/returns-exchanges" className="underline">Read the full policy</Link></p>
              </div>
            </details>
            <details className="group border-t border-[var(--line)]">
              <summary className="flex cursor-pointer items-center justify-between py-3">
                <span className="text-[13px]">Product information</span>
                <span className="text-[var(--muted)] group-open:hidden">+</span>
                <span className="hidden text-[var(--muted)] group-open:inline">−</span>
              </summary>
              <div className="space-y-2 pb-3 text-[13px] leading-6 text-[var(--muted)]">
                <p>Manufacturer: {product.details.manufacturer ?? "AARAM Studio, Kathmandu"}</p>
                <p>Country of origin: {product.details.countryOfOrigin ?? "Nepal"}</p>
                <p>SKU: {product.variants[0]?.sku ?? "—"}</p>
              </div>
            </details>
          </div>
        </div>
      </div>

      <section className="mt-16 border-t border-line pt-10">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl md:text-3xl">Reviews</h2>
          <p className="text-[11.5px] text-[var(--muted)]">
            {reviews.length} verified {reviews.length === 1 ? "review" : "reviews"}
          </p>
        </div>
        {reviews.length ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {reviews.map((review) => (
              <article key={review.publicId} className="card p-5">
                <p className="text-sm tracking-[0.2em]">{"★".repeat(review.rating)}<span className="text-[var(--line-strong)]">{"★".repeat(5 - review.rating)}</span></p>
                {review.title ? <p className="mt-2 text-sm">{review.title}</p> : null}
                {review.body ? <p className="mt-2 text-[13px] leading-6 text-[var(--muted)]">{review.body}</p> : null}
                <p className="mt-3 text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">
                  {review.user.displayName ?? "Verified customer"} · Verified purchase
                </p>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-[var(--muted)]">
            No reviews yet. Reviews are open to customers with a delivered order.
          </p>
        )}
      </section>

      {related.products.length > 1 ? (
        <section className="mt-20">
          <h2 className="text-2xl md:text-3xl">You may also like</h2>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
            {related.products.filter((item) => item.slug !== product.slug).slice(0, 4).map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
