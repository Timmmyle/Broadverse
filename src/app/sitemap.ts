import type { MetadataRoute } from "next";
import { GAMES_SEO_LIST } from "@/lib/gamesSeo";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://vuiga.com";

  const gameUrls = GAMES_SEO_LIST.map((game) => ({
    url: `${baseUrl}/${game.slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily" as const,
      priority: 1.0,
    },
    ...gameUrls,
  ];
}
