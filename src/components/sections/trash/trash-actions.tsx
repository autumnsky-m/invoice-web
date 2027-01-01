import { RotateCcw, Trash2 } from "lucide-react"
import { useRef, useState, type RefObject } from "react"

import { SelectionBar } from "@/components/common/selection-bar"
import { Button } from "@/components/ui/button"
import type { Selection } from "@/hooks/use-selection"
import { formatNumber } from "@/lib/format"
import {
  contentsLabel,
  namesLabel,
  trashContentOf,
  trashNameOf,
  trashSelectionOf,
  type TrashItem,
} from "@/lib/quote/selection"
import { documentCounts, type TrashBatch } from "@/lib/quote/trash"

import { TrashDialog } from "./trash-dialog"
import { resolveManyTrashItems, resolveTrashItem } from "./trash-operations"

/** 휴지통의 다중 선택 막대와 일괄 복원·영구 삭제 확인 창 */
export function BulkTrashBar({
  selection,
  focusRef,
}: {
  selection: Selection<TrashItem>
  focusRef: RefObject<HTMLElement | null>
}) {
  const restoreRef = useRef<HTMLButtonElement>(null)
  const purgeRef = useRef<HTMLButtonElement>(null)
  const [request, setRequest] = useState<{
    action: "restore" | "purge"
    items: TrashItem[]
  } | null>(null)
  const empty = !selection.picked.length

  return (
    <SelectionBar selection={selection}>
      <Button
        ref={restoreRef}
        type="button"
        size="lg"
        variant="outline"
        className="text-primary"
        disabled={empty}
        onClick={() =>
          setRequest({ action: "restore", items: selection.picked })
        }
      >
        <RotateCcw aria-hidden />
        복원
      </Button>
      <Button
        ref={purgeRef}
        type="button"
        size="lg"
        variant="destructive"
        disabled={empty}
        onClick={() => setRequest({ action: "purge", items: selection.picked })}
      >
        <Trash2 aria-hidden />
        영구 삭제
      </Button>
      {request && (
        <TrashDialog
          action={request.action}
          name={`선택한 ${formatNumber(request.items.length)}개 항목`}
          open
          onOpenChange={(open) => {
            if (!open) setRequest(null)
          }}
          onConfirm={async () => {
            const outcome = await resolveManyTrashItems(
              request.items.map(trashSelectionOf),
              request.action
            )
            if (outcome === "done") {
              selection.stop()
              requestAnimationFrame(() => focusRef.current?.focus())
            }
            return outcome !== "failed"
          }}
          triggerRef={request.action === "restore" ? restoreRef : purgeRef}
        >
          {contentsLabel(request.items.map(trashContentOf))}을{" "}
          {request.action === "purge" ? (
            <>
              영구 삭제합니다.
              <span className="mt-1 block wrap-anywhere">
                {namesLabel(request.items.map(trashNameOf))}
              </span>
              <span className="mt-1 block font-medium text-destructive">
                영구 삭제하면 복원할 수 없습니다.
              </span>
            </>
          ) : (
            <>
              복원합니다.
              <span className="mt-1 block">
                같은 이름의 폴더가 있으면 합칩니다. 기존 문서는 덮어쓰지
                않습니다.
              </span>
              {request.items.some((item) => {
                const content = trashContentOf(item)
                return "quotes" in content
                  ? content.minutes.length > 0
                  : "writtenOn" in content
              }) && (
                <span className="mt-1 block">
                  복원한 회의록은 비공개입니다.
                </span>
              )}
            </>
          )}
        </TrashDialog>
      )}
    </SelectionBar>
  )
}

export function TrashActions({
  batch,
  child,
  name,
  destination,
  details,
  detailsId,
  merge,
}: {
  batch: TrashBatch
  child?: TrashBatch["quotes"][number] | TrashBatch["minutes"][number]
  name: string
  destination: string
  details: string
  detailsId: string
  merge: boolean
}) {
  const [action, setAction] = useState<"restore" | "purge" | null>(null)
  const restoreRef = useRef<HTMLButtonElement>(null)
  const purgeRef = useRef<HTMLButtonElement>(null)
  const folder = batch.folder && !child
  const count = batch.quotes.length + batch.minutes.length
  const hasMinutes = child ? "writtenOn" in child : batch.minutes.length > 0
  const scope = folder
    ? count
      ? `폴더와 남은 문서(${documentCounts(batch)})를`
      : "빈 폴더를"
    : hasMinutes
      ? "회의록 1건과 후속 업무를"
      : "견적 1건과 모든 안·품목을"
  const selection = trashSelectionOf({ batch, child })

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
          onConfirm={() => resolveTrashItem(selection, action)}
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
              ) : hasMinutes ? (
                "회의록 목록에"
              ) : (
                "미분류 견적에"
              )}{" "}
              복원합니다. {hasMinutes && "복원한 회의록은 비공개입니다."}
              {merge && (
                <span className="mt-2 block rounded-lg bg-accent/70 px-3 py-2 text-accent-foreground">
                  같은 이름의 폴더에 합칩니다. 기존 문서는 덮어쓰지 않습니다.
                </span>
              )}
            </>
          )}
        </TrashDialog>
      )}
    </div>
  )
}
