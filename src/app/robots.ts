import type { MetadataRoute } from "next"

import { siteConfig } from "@/config/site"

/** 검색엔진이 각 화면의 noindex 지시를 읽을 수 있도록 크롤링을 허용합니다(PRD F014). */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
  }
}
