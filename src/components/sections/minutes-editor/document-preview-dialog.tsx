import { FileDown, FileType2 } from "lucide-react"
import type { RefObject } from "react"

import { MinutesDocument } from "@/components/sections/shared-minutes/minutes-document"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { publicMinutes } from "@/lib/minutes/public"
import type { MinutesFormValues } from "@/lib/validations/minutes"

export type DocumentPreview = {
  open: boolean
  // 미리보기를 연 때의 입력. Word와 PDF도 같은 내용으로 받습니다.
  values: MinutesFormValues
}

export function DocumentPreviewDialog({
  preview,
  making,
  returnFocus,
  onClose,
  onDownload,
}: {
  preview: DocumentPreview | null
  making: "word" | "pdf" | null
  // 닫은 뒤 키보드 위치를 둘 [미리보기] 버튼
  returnFocus: RefObject<HTMLButtonElement | null>
  onClose: () => void
  onDownload: (format: "word" | "pdf", values: MinutesFormValues) => void
}) {
  return (
    <Dialog
      open={!!preview?.open}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        finalFocus={returnFocus}
        className="max-h-[92dvh] grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-3xl"
      >
        <DialogHeader className="gap-2 border-b p-4 text-left sm:px-6 sm:py-5">
          <DialogTitle className="text-lg font-bold">
            회의록 미리보기
          </DialogTitle>
          <DialogDescription className="leading-5 break-keep">
            Word·PDF에 들어가는 내용입니다. 회의명, 프로젝트, 회의 메모, 업무
            진행 상태는 넣지 않으며 쪽 나눔은 PDF에서 확인합니다.
          </DialogDescription>
        </DialogHeader>
        <div
          className="overflow-y-auto overscroll-contain px-4 py-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-6"
          role="region"
          tabIndex={0}
          aria-label="회의록 내용"
        >
          {preview && (
            <MinutesDocument data={publicMinutes(preview.values)} asFile />
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-card p-4 sm:px-6">
          <DialogClose
            render={<Button type="button" variant="outline" size="lg" />}
          >
            닫기
          </DialogClose>
          {(["word", "pdf"] as const).map((format) => {
            const Icon = format === "word" ? FileType2 : FileDown
            return (
              <Button
                key={format}
                type="button"
                size="lg"
                variant={format === "word" ? "outline" : "default"}
                // 만드는 동안 눌리지 않게 하되 키보드 위치는 남깁니다.
                disabled={!!making}
                focusableWhenDisabled
                className="data-disabled:pointer-events-none data-disabled:opacity-50"
                onClick={() => {
                  if (preview) onDownload(format, preview.values)
                }}
              >
                <Icon aria-hidden className="max-sm:hidden" />
                {making === format ? (
                  "만드는 중…"
                ) : (
                  <span>
                    {format === "word" ? "Word" : "PDF"}
                    <span className="max-sm:sr-only"> 다운로드</span>
                  </span>
                )}
              </Button>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
