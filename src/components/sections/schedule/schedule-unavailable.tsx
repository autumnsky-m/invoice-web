"use client"

import { CalendarOff } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTransition } from "react"

import { EmptyState } from "@/components/common/empty-state"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { Button } from "@/components/ui/button"

/** 이 달의 일정을 한 번도 읽지 못했을 때 */
export function ScheduleUnavailable() {
  const router = useRouter()
  const [checking, startCheck] = useTransition()
  return (
    <>
      <OperatorPageHeader title="일정" />
      <div className="flex flex-1 flex-col justify-center rounded-b-2xl bg-background/70 px-4 py-10 break-keep">
        <EmptyState
          className="border-0 px-1"
          icon={CalendarOff}
          title="일정을 불러오지 못했습니다"
          description="잠시 뒤 다시 확인해 주세요."
          action={
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={checking}
              onClick={() => {
                // 끊긴 채 다시 읽으면 브라우저의 오류 화면으로 넘어갑니다.
                if (navigator.onLine) startCheck(() => router.refresh())
              }}
            >
              다시 확인
            </Button>
          }
        />
      </div>
    </>
  )
}
