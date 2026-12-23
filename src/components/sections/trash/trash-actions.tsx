import { RotateCcw, Trash2 } from "lucide-react"
import { useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { formatNumber } from "@/lib/format"
import type { TrashBatch } from "@/lib/quote/trash"

import { TrashDialog } from "./trash-dialog"
import { resolveTrashItem } from "./trash-operations"

export function TrashActions({
  batch,
  quoteId,
  name,
  destination,
  details,
  detailsId,
  merge,
}: {
  batch: TrashBatch
  quoteId?: string
  name: string
  destination: string
  details: string
  detailsId: string
  merge: boolean
}) {
  const [action, setAction] = useState<"restore" | "purge" | null>(null)
  const restoreRef = useRef<HTMLButtonElement>(null)
  const purgeRef = useRef<HTMLButtonElement>(null)
  const folder = batch.folder && !quoteId
  const scope = folder
    ? batch.quotes.length
      ? `폴더와 남은 견적 ${formatNumber(batch.quotes.length)}건을`
      : "빈 폴더를"
    : "견적 1건과 모든 안·품목을"

  return (
    <div className="flex items-center justify-end gap-1.5 @max-4xl:gap-2">
      <Button
        variant="outline"
        ref={restoreRef}
        aria-describedby={detailsId}
        aria-label={name + " 복원"}
        className="h-9 text-primary @max-4xl:h-11 @max-4xl:flex-1"
        onClick={() => setAction("restore")}
      >
        <RotateCcw aria-hidden />
        복원
      </Button>
      <Button
        variant="ghost"
        ref={purgeRef}
        aria-describedby={detailsId}
        aria-label={name + " 영구 삭제"}
        className="h-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive @max-4xl:h-11 @max-4xl:flex-1"
        onClick={() => setAction("purge")}
      >
        <Trash2 aria-hidden />
        영구 삭제
      </Button>
      {action && (
        <TrashDialog
          action={action}
          name={name}
          open
          onOpenChange={(open) => {
            if (!open) setAction(null)
          }}
          onConfirm={() =>
            resolveTrashItem(
              quoteId
                ? { kind: "quote", batchId: batch.id, quoteId }
                : {
                    kind: "batch",
                    batchId: batch.id,
                    count: batch.quotes.length,
                  },
              action
            )
          }
          triggerRef={action === "restore" ? restoreRef : purgeRef}
        >
          <span className="mb-3 block text-[13px] wrap-anywhere whitespace-pre-line tabular-nums">
            {details}
          </span>
          {action === "purge" ? (
            <>
              {scope} 영구 삭제합니다.
              <span className="mt-1 block font-medium text-destructive">
                영구 삭제하면 복원할 수 없습니다.
              </span>
            </>
          ) : (
            <>
              {scope}{" "}
              {folder ? (
                "프로젝트에"
              ) : destination ? (
                <span className="wrap-anywhere">‘{destination}’ 폴더에</span>
              ) : (
                "미분류 견적에"
              )}{" "}
              복원합니다.
              {merge && (
                <span className="mt-2 block rounded-lg bg-accent/70 px-3 py-2 text-accent-foreground">
                  같은 이름의 폴더에 합칩니다. 기존 견적은 덮어쓰지 않습니다.
                </span>
              )}
            </>
          )}
        </TrashDialog>
      )}
    </div>
  )
}
