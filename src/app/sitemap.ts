import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://invoice-extractor-lake-delta.vercel.app/", changeFrequency: "monthly", priority: 1 }];
}
