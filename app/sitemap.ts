import type { MetadataRoute } from "next";

const siteUrl = "https://laburoplatform.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return [
    {
      url: siteUrl,
      lastModified,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${siteUrl}/express`,
      lastModified,
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];
}
