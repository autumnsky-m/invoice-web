import { FileSpreadsheet, Link2, Save, Send, Undo2 } from "lucide-react"
import type { Route } from "next"
import { useFormState } from "react-hook-form"
import { toast } from "sonner"
import { useCopyToClipboard } from "usehooks-ts"

import { StatusBadge } from "@/components/common/status-badge"
import { Button } from "@/components/ui/button"
import { SidebarTrigger } from "@/components/ui/sidebar"
import type { QuoteStatus } from "@/lib/validations/quote"

export type EditorStatus = {
  status: QuoteStatus
  sharePath: Route<`/q/${string}`> | null
}

type EditorHeaderProps = EditorStatus & {
  actionRef: React.Ref<HTMLButtonElement>
  pending: boolean
  onSave: () => void
  onPublish: () => void
  onUnpublish: () => void
}

export function EditorHeader({
  status,
  sharePath,
  pending,
  actionRef,
  onSave,
  onPublish,
  onUnpublish,
}: EditorHeaderProps) {
  const { isDirty } = useFormState()
  const [, copy] = useCopyToClipboard()

  async function copyShareLink() {
    if (!sharePath) return
    const copied = await copy(new URL(sharePath, window.location.origin).href)
    if (copied) {
      toast.success("견적서 링크를 복사했습니다.")
    } else {
      toast.error("링크를 복사하지 못했습니다. 클립보드 권한을 확인해 주세요.")
    }
  }

  const exportButton = (
    <Button
      type="button"
      variant="outline"
      size="lg"
      disabled={pending}
      onClick={() => toast.info("Excel 내보내기 기능은 아직 준비 중입니다.")}
    >
      <FileSpreadsheet aria-hidden />
      Excel 내보내기
    </Button>
  )

  return (
    <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b bg-card px-4 py-3 md:min-h-18 md:px-7">
      <div className="flex min-w-0 items-center gap-3 md:gap-4">
        <SidebarTrigger
          aria-label="사이드바 열기 또는 닫기"
          className="-ml-2 size-10 text-muted-foreground [&_svg]:size-5! [&_svg]:stroke-[1.7]"
        />
        <span aria-hidden className="h-4 w-px shrink-0 bg-border" />
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h1 className="text-xl font-bold tracking-tight md:text-2xl">
            견적 작성
          </h1>
          <StatusBadge status={status} />
          <span
            role="status"
            className="text-xs font-medium text-muted-foreground empty:hidden"
          >
            {pending ? "처리 중…" : isDirty && "저장하지 않은 변경 있음"}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-[440px]:[&_svg]:hidden [&>button]:font-semibold max-sm:[&>button]:flex-auto max-sm:[&>button]:px-2">
        {status === "published" ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={pending}
              onClick={onUnpublish}
            >
              <Undo2 aria-hidden />
              발행 취소
            </Button>
            <Button
              type="button"
              size="lg"
              ref={actionRef}
              onClick={copyShareLink}
              disabled={pending || !sharePath}
            >
              <Link2 aria-hidden />
              링크 복사
            </Button>
            {exportButton}
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={pending}
              ref={actionRef}
              onClick={onSave}
            >
              <Save aria-hidden />
              임시저장
            </Button>
            {exportButton}
            <Button
              type="button"
              size="lg"
              disabled={pending}
              onClick={onPublish}
            >
              <Send aria-hidden />
              발행
            </Button>
          </>
        )}
      </div>
    </header>
  )
}
