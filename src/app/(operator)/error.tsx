"use client"

import { CloudAlert, RotateCcw } from "lucide-react"
import Link from "next/link"
import { useTransition } from "react"

import { StatusMessage } from "@/components/common/status-message"
import { Button, buttonVariants } from "@/components/ui/button"

// 회원에게는 고객용 문의처 대신 다시 시도와 목록 이동을 안내합니다.
export default function OperatorError({
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const [pending, startTransition] = useTransition()
  return (
    <StatusMessage
      icon={CloudAlert}
      title="화면을 불러오지 못했습니다"
      description="인터넷 연결을 확인한 뒤 다시 시도해 주세요."
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            type="button"
            size="lg"
            className="min-w-32 font-semibold"
            onClick={() => startTransition(retry)}
            disabled={pending}
            aria-busy={pending}
          >
            <RotateCcw
              aria-hidden
              className={pending ? "motion-safe:animate-spin" : undefined}
            />
            {pending ? "불러오는 중" : "다시 시도"}
          </Button>
          <Link
            href="/quotes"
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            프로젝트 목록
          </Link>
        </div>
      }
    />
  )
}
