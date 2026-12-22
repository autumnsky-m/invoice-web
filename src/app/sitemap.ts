import type { MetadataRoute } from "next"

import { siteConfig } from "@/config/site"

/** 모든 화면이 검색 제외 대상이므로 고객 견적서 링크를 포함해 어떤 주소도 싣지 않습니다(PRD F014). */
const publicRoutes: string[] = []

/** /sitemap.xml 자동 생성 */
export default function sitemap(): MetadataRoute.Sitemap {
  return publicRoutes.map((route) => ({
    url: `${siteConfig.url}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: route === "" ? 1 : 0.7,
  }))
}
