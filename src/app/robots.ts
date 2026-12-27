import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// O Google pode ler o site e os documentos públicos; as telas do app ficam de fora.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/painel", "/admin", "/aceite", "/auth", "/api"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
