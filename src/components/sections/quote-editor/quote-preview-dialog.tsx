import { FileDown, FileSpreadsheet } from "lucide-react"

import { CustomerQuote } from "@/components/sections/customer-quote/customer-quote"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { QuoteDownload, QuoteFormat } from "@/lib/quote/download"
import type { CustomerQuote as Quote } from "@/lib/quote/types"

export type Preview = {
  // 닫히는 동안에도 내용이 남도록 열림 상태를 따로 둡니다.
  open: boolean
  quote: Quote
  index: number
  input: QuoteDownload
}

export function QuotePreviewDialog({
  preview,
  making,
  onChange,
  onDownload,
}: {
  preview: Preview | null
  making: QuoteFormat | null
  onChange: (value: Preview) => void
  onDownload: (format: QuoteFormat, preview: Preview) => void
}) {
  return (
    <Dialog
      open={!!preview?.open}
      onOpenChange={(open) => {
        if (!open && preview) onChange({ ...preview, open: false })
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[92dvh] grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-[min(64rem,calc(100%-2rem))]"
      >
        <DialogHeader className="gap-2 border-b p-4 text-left sm:px-6 sm:py-5">
          <DialogTitle className="text-lg font-bold">
            견적서 미리보기
          </DialogTitle>
          <DialogDescription className="leading-5 break-keep">
            고객에게 보일 견적서입니다. PDF는 지금 보는 안을, Excel은 모든 안을
            받습니다.
          </DialogDescription>
        </DialogHeader>
        <div
          className="overflow-y-auto overscroll-contain bg-background outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          role="region"
          tabIndex={0}
          aria-label="견적서 내용"
        >
          {preview && (
            <CustomerQuote
              quote={preview.quote}
              preview={{
                index: preview.index,
                onIndexChange: (index) => onChange({ ...preview, index }),
              }}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-card p-4 sm:px-6">
          <DialogClose
            render={<Button type="button" variant="outline" size="lg" />}
          >
            닫기
          </DialogClose>
          {(["excel", "pdf"] as const).map((format) => {
            const Icon = format === "excel" ? FileSpreadsheet : FileDown
            return (
              <Button
                key={format}
                type="button"
                size="lg"
                variant={format === "excel" ? "outline" : "default"}
                // 만드는 동안 눌리지 않게 하되 키보드 위치는 남깁니다.
                disabled={!!making}
                focusableWhenDisabled
                className="data-disabled:pointer-events-none data-disabled:opacity-50"
                onClick={() => {
                  if (preview) onDownload(format, preview)
                }}
              >
                <Icon aria-hidden className="max-sm:hidden" />
                {making === format ? (
                  "만드는 중…"
                ) : (
                  <span>
                    {format === "excel" ? "Excel" : "PDF"}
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
