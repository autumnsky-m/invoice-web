"use client" // 오류 경계는 반드시 클라이언트 컴포넌트여야 합니다.

import { RotateCcw, TriangleAlert } from "lucide-react"
import { useEffect } from "react"

import { Button } from "@/components/ui/button"

import "./globals.css"

/**
 * 루트 레이아웃까지 실패했을 때의 최후 오류 화면
 * - 루트 layout.tsx를 대체하므로 <html>·<body>와 전역 스타일을 직접 포함합니다.
 * - metadata를 쓸 수 없어 React <title>로 탭 제목을 지정합니다.
 * - 테마 프로바이더가 없어 <html>에 `dark` 클래스가 붙지 않으므로 항상 라이트 테마로 표시됩니다.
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
        <title>오류가 발생했습니다</title>
        <div className="flex size-14 items-center justify-center rounded-full bg-destructive/10">
          <TriangleAlert className="size-7 text-destructive" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">
            문제가 발생했습니다
          </h1>
          <p className="text-muted-foreground">
            일시적인 오류일 수 있습니다. 잠시 후 다시 시도해 주세요.
          </p>
        </div>
        <Button onClick={() => retry()}>
          <RotateCcw data-icon="inline-start" />
          다시 시도
        </Button>
      </body>
    </html>
  )
}
