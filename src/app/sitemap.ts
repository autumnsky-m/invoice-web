import type { MetadataRoute } from "next"

import { siteConfig } from "@/config/site"

/** 공개 페이지 목록 — 새 공개 페이지를 만들면 여기에 경로를 추가하세요. */
const publicRoutes = ["", "/components", "/login", "/signup"]

/** /sitemap.xml 자동 생성 */
export default function sitemap(): MetadataRoute.Sitemap {
  return publicRoutes.map((route) => ({
    url: `${siteConfig.url}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: route === "" ? 1 : 0.7,
  }))
}
