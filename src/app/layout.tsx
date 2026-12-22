import type { Metadata, Viewport } from "next"

import { Providers } from "@/components/providers/providers"
import { notoSansKr } from "@/config/fonts"
import { siteConfig } from "@/config/site"

import "./globals.css"

/** 고객 견적서 제목과 링크 미리보기에는 고객명이나 행사명을 넣지 않습니다(PRD F014). */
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
  // 모든 화면을 검색에서 제외합니다. 루트를 대체하는 global-error.tsx도 같은 지시를 사용합니다.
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
      className={`${notoSansKr.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
