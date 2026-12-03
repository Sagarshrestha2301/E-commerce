import type { MetadataRoute } from "next";
import { appBaseUrl } from "@/lib/app-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/account", "/checkout", "/cart", "/login", "/api/"]
      }
    ],
    sitemap: `${appBaseUrl()}/sitemap.xml`
  };
}
