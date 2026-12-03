import type { MetadataRoute } from "next";
import { appBaseUrl } from "@/lib/app-url";
import { listCategories, listProducts } from "@/server/services/catalog";

export const dynamic = "force-dynamic";

const publicRoutes: MetadataRoute.Sitemap = [
  { url: "/", changeFrequency: "daily", priority: 1 },
  { url: "/shop", changeFrequency: "daily", priority: 0.9 },
  { url: "/about", changeFrequency: "yearly", priority: 0.5 },
  { url: "/contact", changeFrequency: "yearly", priority: 0.5 },
  { url: "/policies/shipping", changeFrequency: "yearly", priority: 0.4 },
  { url: "/policies/returns-exchanges", changeFrequency: "yearly", priority: 0.4 },
  { url: "/policies/privacy", changeFrequency: "yearly", priority: 0.3 },
  { url: "/policies/terms", changeFrequency: "yearly", priority: 0.3 }
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appBaseUrl();
  const entries: MetadataRoute.Sitemap = publicRoutes.map((route) => ({
    ...route,
    url: `${base}${route.url === "/" ? "" : route.url}`
  }));

  try {
    const [categories, products] = await Promise.all([
      listCategories(),
      listProducts({}, 1, 200)
    ]);
    for (const category of categories) {
      entries.push({
        url: `${base}/shop/${category.slug}`,
        changeFrequency: "weekly",
        priority: 0.7
      });
    }
    for (const product of products.products) {
      entries.push({
        url: `${base}/product/${product.slug}`,
        changeFrequency: "weekly",
        priority: 0.8
      });
    }
  } catch {
    // The catalogue is unavailable (for example during a database-less build);
    // the static routes are still worth publishing.
  }

  return entries;
}
