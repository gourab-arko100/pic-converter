import type { MetadataRoute } from "next";
import { tools } from "../lib/tools";
import { siteURL } from "../lib/site-url";
export default function sitemap(): MetadataRoute.Sitemap {
  return siteURL
    ? [{ url: siteURL }, ...tools.map(([id]) => ({ url: siteURL + "/" + id }))]
    : [];
}
