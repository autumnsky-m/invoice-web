import { CloudAlert, RotateCcw } from "lucide-react"
import { useTransition } from "react"

import { ContactInfo } from "@/components/common/contact-info"
import { StatusMessage } from "@/components/common/status-message"
import { Button } from "@/components/ui/button"

export const loadErrorTitle = "일시적으로 불러오지 못했습니다"

/** 일반 오류와 루트 레이아웃 오류가 공유하는 고객 안내입니다(F015). */
export function LoadError({ retry }: { retry: () => void }) {
  const [pending, startTransition] = useTransition()
  return (
    <StatusMessage
      icon={CloudAlert}
      title={loadErrorTitle}
      description="잠시 후 다시 시도해 주세요."
      action={
        <Button
          type="button"
          size="lg"
          className="h-11 min-w-32 rounded-[10px] font-semibold"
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
      }
    >
      <ContactInfo condition="문제가 계속되면" />
    </StatusMessage>
  )
}
