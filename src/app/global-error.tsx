"use client" // 오류 경계는 반드시 클라이언트 컴포넌트여야 합니다.

import { RotateCcw, TriangleAlert } from "lucide-react"
import { useEffect } from "react"

import { Button } from "@/components/ui/button"

import "./globals.css"

/**
 * 루트 레이아웃까지 실패했을 때의 최후 오류 화면
 * - 루트 layout.tsx를 대체하므로 <html>·<body>와 전역 스타일을 직접 포함합니다(헤더·푸터 없음).
 * - metadata를 쓸 수 없어 React <title>·<meta>로 탭 제목과 noindex를 지정합니다.
 * - 테마 프로바이더가 없어 <html>에 `dark` 클래스가 붙지 않으므로 항상 라이트 테마로 표시됩니다.
 * - 원본 오류 문구는 보여주지 않고, 국문·영문을 함께 적습니다(app/error.tsx와 같은 문구).
 * 일반적인 페이지 오류는 app/error.tsx가 처리합니다.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  useEffect(() => {
    // TODO: 오류 모니터링 서비스(예: Sentry)로 전송
    console.error(error)
  }, [error])

  return (
    <html lang="ko">
      <body className="flex min-h-svh flex-col items-center justify-center gap-6 p-6 text-center antialiased">
        <title>일시적으로 불러오지 못했습니다</title>
        {/* 루트 레이아웃의 metadata를 받지 못하므로 noindex를 직접 넣습니다(PRD F008) */}
        <meta name="robots" content="noindex, nofollow, noarchive" />
        <div className="flex size-14 items-center justify-center rounded-full bg-destructive/10">
          <TriangleAlert className="size-7 text-destructive" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-balance">
            일시적으로 불러오지 못했습니다
          </h1>
          <p className="text-muted-foreground">
            We couldn&apos;t load this quotation. Please try again.
          </p>
        </div>
        <Button onClick={() => retry()}>
          <RotateCcw data-icon="inline-start" />
          다시 시도 / Try again
        </Button>
      </body>
    </html>
  )
}
