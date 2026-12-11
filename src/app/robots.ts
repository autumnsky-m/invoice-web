import type { MetadataRoute } from "next"

import { siteConfig } from "@/config/site"

/** /robots.txt 자동 생성 — 대시보드·설정 등 비공개 영역은 검색엔진 수집 제외 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/settings"],
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
  }
}
