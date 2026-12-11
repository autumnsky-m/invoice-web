import type { Route } from "next"

/**
 * 사이트 전역 설정
 * 사이트 이름·설명·주소·메뉴를 이 파일 한 곳에서 관리합니다.
 * 헤더, 푸터, 메타데이터(SEO), sitemap이 모두 이 값을 참조합니다.
 */

export type NavItem = {
  title: string
  /** 앱 내부 주소 — 존재하지 않는 페이지면 타입 오류 (typedRoutes) */
  href: Route
}

export const siteConfig = {
  name: "Starter Kit",
  description:
    "Next.js 16 · TypeScript · Tailwind CSS · shadcn/ui 기반의 모던 웹 스타터킷",
  /** 배포 주소 — 환경 변수 NEXT_PUBLIC_SITE_URL로 덮어쓸 수 있습니다. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  locale: "ko_KR",
  /** 상단(마케팅) 메뉴 */
  mainNav: [
    { title: "홈", href: "/" },
    { title: "컴포넌트", href: "/components" },
    { title: "대시보드", href: "/dashboard" },
  ] satisfies NavItem[],
  /** 외부 링크 */
  links: {
    github: "https://github.com",
  },
  /** 푸터 메뉴 */
  footerNav: [
    { title: "로그인", href: "/login" },
    { title: "회원가입", href: "/signup" },
    { title: "설정", href: "/settings" },
  ] satisfies NavItem[],
} as const

export type SiteConfig = typeof siteConfig
