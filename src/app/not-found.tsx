import { FileQuestion } from "lucide-react"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "찾을 수 없음",
}

/**
 * 찾을 수 없음 — 없는 주소, 그리고 견적서 링크의 접근 판정 실패(작성 중·철회·토큰 중복 포함)를 한 화면으로 안내합니다.
 * 사유를 구별해 보여주지 않고, 견적서의 언어를 알 수 없으므로 국문·영문을 함께 적습니다(PRD "화면 상태").
 * 고객용 화면이라 "홈으로" 같은 이동 링크는 두지 않습니다.
 */
export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-muted">
        <FileQuestion className="size-7 text-muted-foreground" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-balance">
          링크가 올바르지 않거나 더 이상 사용할 수 없습니다
        </h1>
        <p className="text-muted-foreground">
          This link is invalid or no longer available.
        </p>
      </div>
      {/* TODO: 발행자 문의처(연락처) 값이 정해지면 표시 */}
      <div className="space-y-1 text-sm text-muted-foreground">
        <p>견적서를 보내 드린 담당자에게 링크를 다시 요청해 주세요.</p>
        <p>Please ask the person who sent you the quotation for a new link.</p>
      </div>
    </div>
  )
}
