"use client" // 오류 경계는 반드시 클라이언트 컴포넌트여야 합니다.

import { RotateCcw, TriangleAlert } from "lucide-react"
import { useEffect } from "react"

import { Button } from "@/components/ui/button"

/**
 * 오류 화면 — Notion 장애·데이터 검증 실패처럼 견적서를 불러오지 못했을 때 표시합니다.
 * - Next.js 16: props가 `{ error, retry }` 입니다. (이전 버전의 `reset` 아님)
 * - 원본 오류 문구·토큰·ID는 화면에 보여주지 않습니다(원인은 서버 로그에만).
 * - 견적서의 언어를 알 수 없으므로 국문·영문을 함께 적습니다(PRD "화면 상태").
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
      {/* TODO: 발행자 문의처(연락처) 값이 정해지면 표시 */}
      <div className="space-y-1 text-sm text-muted-foreground">
        <p>문제가 계속되면 견적서를 보내 드린 담당자에게 문의해 주세요.</p>
        <p>
          If the problem continues, please contact the person who sent you the
          quotation.
        </p>
      </div>
    </div>
  )
}
