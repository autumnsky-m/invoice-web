"use client" // 오류 경계는 반드시 클라이언트 컴포넌트여야 합니다.

import { RotateCcw, TriangleAlert } from "lucide-react"
import Link from "next/link"
import { useEffect } from "react"

import { Button, buttonVariants } from "@/components/ui/button"

/**
 * 예기치 않은 오류 화면
 * Next.js 16: props가 `{ error, retry }` 입니다. (이전 버전의 `reset` 아님)
 */
export default function ErrorPage({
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
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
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
      <div className="flex gap-2">
        <Button onClick={() => retry()}>
          <RotateCcw data-icon="inline-start" />
          다시 시도
        </Button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          홈으로
        </Link>
      </div>
    </div>
  )
}
