import type { MetadataRoute } from "next"

import { siteConfig } from "@/config/site"

/**
 * 검색엔진에 알릴 공개 페이지 목록 — 지금은 비어 있습니다.
 * 모든 화면이 noindex(루트 layout.tsx, PRD F008)라 색인할 페이지가 없고,
 * noindex 페이지를 사이트맵에 넣으면 검색엔진에 서로 반대되는 신호를 줍니다.
 * 색인할 공개 페이지가 생기면 그 페이지의 robots를 풀고 여기에 경로를 추가하세요.
 * 공유 토큰이 들어가는 견적서 경로는 넣지 않습니다(PRD 접근 규칙).
 */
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
