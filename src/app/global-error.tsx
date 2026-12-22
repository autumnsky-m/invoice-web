"use client"

import { LoadError, loadErrorTitle } from "@/components/sections/load-error"
import { notoSansKr } from "@/config/fonts"

import "./globals.css"

/** 루트 레이아웃에 오류가 발생해도 자체 문서와 스타일로 안내를 표시합니다(PRD F015). */
export default function GlobalError({
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  return (
    <html lang="ko" className={`${notoSansKr.variable} h-full antialiased`}>
      <body className="flex flex-col">
        {/* 루트의 metadata를 상속받지 않으므로 제목과 검색 제외 지시를 직접 둡니다(PRD F014). */}
        <title>{loadErrorTitle}</title>
        <meta name="robots" content="noindex, nofollow, noarchive" />
        <main className="flex min-h-svh flex-1 flex-col items-center justify-center">
          <LoadError retry={retry} />
        </main>
      </body>
    </html>
  )
}
