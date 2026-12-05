import Link from "next/link";
import { FilterDisclosure } from "@/components/store/FilterDisclosure";
import { ProductCard } from "@/components/store/ProductCard";
import { listCategories, listFilters, listProducts } from "@/server/services/catalog";

type SearchParams = Record<string, string | string[] | undefined>;

function value(params: SearchParams, key: string): string | undefined {
  const raw = params[key];
  return Array.isArray(raw) ? raw[0] : raw;
}

export async function ShopScreen({
  categorySlug,
  searchParams
}: {
  categorySlug?: string;
  searchParams: SearchParams;
}) {
  const [filters, categories] = await Promise.all([listFilters(), listCategories()]);
  const category = categorySlug ? categories.find((item) => item.slug === categorySlug) : undefined;
  const sale = value(searchParams, "sale") === "true";
  const page = Math.max(1, Number(value(searchParams, "page") ?? "1") || 1);
  const limit = 12;

  const result = await listProducts(
    {
      category: categorySlug,
      audience: value(searchParams, "audience"),
      size: value(searchParams, "size"),
      color: value(searchParams, "color"),
      material: value(searchParams, "material"),
      minPrice: value(searchParams, "minPrice") ? Number(value(searchParams, "minPrice")) : undefined,
      maxPrice: value(searchParams, "maxPrice") ? Number(value(searchParams, "maxPrice")) : undefined,
      inStock: value(searchParams, "inStock") === "true",
      sale,
      sort: value(searchParams, "sort"),
      q: value(searchParams, "q")
    },
    page,
    limit
  );

  const activeFilters = [
    ["audience", filters.audiences.find((item) => item.code === value(searchParams, "audience"))?.name],
    ["size", filters.sizes.find((item) => item.code === value(searchParams, "size"))?.label],
    ["color", filters.colors.find((item) => item.code === value(searchParams, "color"))?.name],
    ["material", filters.materials.find((item) => item.code === value(searchParams, "material"))?.name],
    ["inStock", value(searchParams, "inStock") === "true" ? "In stock" : undefined],
    ["sale", sale ? "On sale" : undefined],
    ["minPrice", value(searchParams, "minPrice") ? `Min NPR ${Number(value(searchParams, "minPrice")) / 100}` : undefined],
    ["maxPrice", value(searchParams, "maxPrice") ? `Max NPR ${Number(value(searchParams, "maxPrice")) / 100}` : undefined]
  ].filter(([, label]) => Boolean(label)) as [string, string][];

  // Re-mount the grid when the filters change so the stagger replays and the
  // new pieces feel like they were laid out rather than swapped.
  const gridKey = Object.entries(searchParams)
    .map(([key, raw]) => `${key}=${Array.isArray(raw) ? raw[0] : (raw ?? "")}`)
    .sort()
    .join("&");

  function pageHref(target: number) {
    const params = new URLSearchParams();
    for (const [key, raw] of Object.entries(searchParams)) {
      const item = Array.isArray(raw) ? raw[0] : raw;
      if (item && key !== "page") params.set(key, item);
    }
    params.set("page", String(target));
    return `?${params.toString()}`;
  }

  return (
    <div className="shell pb-20 pt-10 md:pt-14">
      <div className="border-b border-line pb-7">
        <h1>{sale ? "Sale" : (category?.name ?? "All clothing")}</h1>
        <p className="mt-3 max-w-xl text-[13.5px] leading-6 text-[var(--muted)]">
          {sale
            ? "Selected pieces at reduced prices. Cash on delivery available across Nepal."
            : (category?.description ??
              "Shirts, trousers, dresses and layers for everyday wear.")}
        </p>
      </div>

      <div className="my-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] tabular-nums text-[var(--muted)]">
          {result.total} {result.total === 1 ? "piece" : "pieces"}
        </p>
        <form method="get" className="flex items-center gap-2" role="search">
          {Object.entries(searchParams).map(([key, raw]) =>
            key !== "sort" && raw ? (
              <input key={key} type="hidden" name={key} value={Array.isArray(raw) ? raw[0] : raw} />
            ) : null
          )}
          <label htmlFor="sort" className="text-[11px] text-[var(--muted)]">
            Sort
          </label>
          <select
            id="sort"
            name="sort"
            defaultValue={value(searchParams, "sort") ?? "newest"}
            className="select w-auto py-1.5 text-[13px]"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="popular">Most loved</option>
          </select>
          <button type="submit" className="btn btn-ghost text-[12px]">
            Apply
          </button>
        </form>
      </div>

      <div className="grid gap-10 lg:grid-cols-[230px_1fr]">
        <aside className="lg:sticky lg:top-28 lg:h-fit">
          <FilterDisclosure activeCount={activeFilters.length}>
          <form method="get" className="border-t border-line pt-5 lg:border lg:p-5 lg:pt-5">
            {categorySlug ? <input type="hidden" name="category" value={categorySlug} /> : null}
            <div className="grid grid-cols-2 gap-x-4 gap-y-5 lg:block lg:space-y-5">
            <div className="col-span-2 lg:col-auto">
              <p className="label">Category</p>
              <div className="space-y-1 text-sm">
                <Link
                  href="/shop"
                  className={`flex min-h-11 items-center transition-colors hover:text-ink ${
                    categorySlug ? "text-[var(--muted)]" : "underline"
                  }`}
                >
                  All
                </Link>
                {categories.map((item) => (
                  <Link
                    key={item.id}
                    href={`/shop/${item.slug}`}
                    className={`flex min-h-11 items-center transition-colors hover:text-ink ${
                      item.slug === categorySlug ? "underline" : "text-[var(--muted)]"
                    }`}
                  >
                    {item.name}
                  </Link>
                ))}
              </div>
            </div>
            <div>
              <label className="label" htmlFor="audience">Audience</label>
              <select id="audience" name="audience" defaultValue={value(searchParams, "audience") ?? ""} className="select">
                <option value="">All</option>
                {filters.audiences.map((item) => (
                  <option key={item.code} value={item.code}>{item.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="size">Size</label>
              <select id="size" name="size" defaultValue={value(searchParams, "size") ?? ""} className="select">
                <option value="">Any</option>
                {filters.sizes.map((item) => (
                  <option key={item.code} value={item.code}>{item.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="color">Colour</label>
              <select id="color" name="color" defaultValue={value(searchParams, "color") ?? ""} className="select">
                <option value="">Any</option>
                {filters.colors.map((item) => (
                  <option key={item.code} value={item.code}>{item.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="material">Material</label>
              <select id="material" name="material" defaultValue={value(searchParams, "material") ?? ""} className="select">
                <option value="">Any</option>
                {filters.materials.map((item) => (
                  <option key={item.code} value={item.code}>{item.name}</option>
                ))}
              </select>
            </div>
            <div className="col-span-2 lg:col-auto">
              <p className="label">Price (NPR)</p>
              <div className="flex gap-2">
                <input
                  name="minPrice"
                  type="number"
                  min="0"
                  aria-label="Minimum price in NPR"
                  placeholder="Min"
                  defaultValue={value(searchParams, "minPrice") ?? ""}
                  className="input"
                />
                <input
                  name="maxPrice"
                  type="number"
                  min="0"
                  aria-label="Maximum price in NPR"
                  placeholder="Max"
                  defaultValue={value(searchParams, "maxPrice") ?? ""}
                  className="input"
                />
              </div>
              <p className="mt-1 text-[10px] text-[var(--muted)]">Prices entered in rupees</p>
            </div>
            <label className="col-span-2 flex min-h-11 items-center gap-2 text-sm lg:col-auto">
              <input
                type="checkbox"
                name="inStock"
                value="true"
                defaultChecked={value(searchParams, "inStock") === "true"}
              />
              In stock only
            </label>
            <label className="col-span-2 flex min-h-11 items-center gap-2 text-sm lg:col-auto">
              <input
                type="checkbox"
                name="sale"
                value="true"
                defaultChecked={sale}
              />
              On sale only
            </label>
            </div>
            <button type="submit" className="btn mt-5 w-full">Apply filters</button>
            {activeFilters.length ? (
              <Link href={categorySlug ? `/shop/${categorySlug}` : "/shop"} className="mt-3 flex min-h-11 items-center justify-center text-center text-[12px] underline decoration-[var(--line)] underline-offset-4">
                Clear filters
              </Link>
            ) : null}
          </form>
          </FilterDisclosure>
        </aside>

        <div>
          {activeFilters.length ? (
            <div className="mb-5 flex flex-wrap gap-2">
              {activeFilters.map(([key, label]) => (
                <span key={key} className="badge">{label}</span>
              ))}
            </div>
          ) : null}
          {result.products.length ? (
            <div key={gridKey} className="stagger grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-3">
              {result.products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="border-t border-line py-24 text-center">
              <p className="text-xl">Nothing matches those filters yet.</p>
              <p className="mx-auto mt-2 max-w-sm text-[13px] text-[var(--muted)]">
                Try removing a filter or exploring another category.
              </p>
              <Link href="/shop" className="btn btn-outline mt-6">Browse everything</Link>
            </div>
          )}

          {result.total > limit ? (
            <div className="mt-12 flex items-center justify-center gap-3 text-sm">
              {page > 1 ? <Link href={pageHref(page - 1)} className="btn btn-outline">Previous</Link> : null}
              <span className="text-[11px] tabular-nums text-[var(--muted)]">
                Page {page} of {Math.ceil(result.total / limit)}
              </span>
              {page * limit < result.total ? <Link href={pageHref(page + 1)} className="btn btn-outline">Next</Link> : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
