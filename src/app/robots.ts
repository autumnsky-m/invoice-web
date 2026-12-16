import type { MetadataRoute } from "next"

import { siteConfig } from "@/config/site"

/**
 * /robots.txt 자동 생성
 * 견적서 경로는 여기서 막지 않습니다. 막으면 검색엔진이 페이지의 noindex를 읽지 못해
 * 주소가 검색 결과에 남을 수 있습니다(PRD 접근 규칙). 노출 차단은 noindex 메타·헤더로 합니다.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
  }
}
