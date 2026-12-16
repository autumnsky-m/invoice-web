import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"

import { SiteFooter } from "@/components/layout/site-footer"
import { SiteHeader } from "@/components/layout/site-header"
import { Providers } from "@/components/providers/providers"
import { siteConfig } from "@/config/site"

import "./globals.css"

// globals.css의 @theme에서 `--font-sans`, `--font-geist-mono` 변수를 사용합니다.
const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

/** 전역 SEO 메타데이터 — 각 페이지에서 title만 지정하면 "페이지명 | 사이트명"으로 표시됩니다. */
export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  openGraph: {
    type: "website",
    locale: siteConfig.locale,
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: siteConfig.name,
    description: siteConfig.description,
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.name,
    description: siteConfig.description,
  },
  // 모든 화면을 검색엔진에서 제외합니다(PRD F008). 루트에 한 번 두면 안내·찾을 수 없음·오류 화면과
  // 앞으로 만들 견적서 화면에 모두 적용됩니다. global-error.tsx는 루트를 대체하므로 따로 넣었습니다.
  robots: { index: false, follow: false, noarchive: true },
}

/** 모바일 브라우저 상단 바 색상 — 라이트 테마 고정이므로 한 값만 씁니다. */
export const viewport: Viewport = {
  themeColor: "#ffffff",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: next-themes가 <html>의 class를 변경하므로 필요
    <html
      lang="ko"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Providers>
          {/* 모든 화면이 같은 고객용 레이아웃이므로 루트에서 감쌉니다.
              라우트 그룹에 두면 루트 not-found.tsx가 헤더·푸터를 받지 못합니다. */}
          <SiteHeader />
          <main className="flex flex-1 flex-col">{children}</main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  )
}
