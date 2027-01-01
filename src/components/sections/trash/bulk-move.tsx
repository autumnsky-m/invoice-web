import { Trash2 } from "lucide-react"
import { useRef, useState, type RefObject } from "react"

import { SelectionBar } from "@/components/common/selection-bar"
import { Button } from "@/components/ui/button"
import type { Selection } from "@/hooks/use-selection"
import { formatNumber } from "@/lib/format"
import type { MinutesListRow } from "@/lib/minutes/list"
import {
  BLOCKED_HINT,
  contentsLabel,
  unmatchedCount,
  type Movable,
} from "@/lib/quote/selection"
import { RETENTION_DAYS } from "@/lib/quote/trash"
import type { QuoteListRow } from "@/lib/quote/types"

import { TrashDialog } from "./trash-dialog"
import { moveManyItems } from "./trash-operations"

/** 목록 화면의 다중 선택 막대와 휴지통 이동 확인 창 */
export function BulkMoveBar<T extends Movable>({
  selection,
  focusRef,
  matches,
}: {
  selection: Selection<T>
  /** 이동한 뒤 키보드 초점을 둘 곳 */
  focusRef: RefObject<HTMLElement | null>
  /** 검색 중일 때 문서가 검색어와 맞는지 */
  matches?: (row: QuoteListRow | MinutesListRow) => boolean
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  // 확인 창을 연 때의 대상을 그대로 보여 주고 옮깁니다. 그 사이의 폴더 구성 변경과 발행은 서버가 거절합니다.
  const [target, setTarget] = useState<T[] | null>(null)
  const unmatched = target && matches ? unmatchedCount(target, matches) : 0

  return (
    <SelectionBar
      selection={selection}
      hint={BLOCKED_HINT}
      note={
        selection.covered
          ? "선택한 폴더에 든 견적은 함께 이동합니다. 빼려면 폴더의 선택을 풀어 주세요."
          : undefined
      }
    >
      <Button
        ref={triggerRef}
        type="button"
        size="lg"
        variant="destructive"
        disabled={!selection.picked.length}
        onClick={() => setTarget(selection.picked)}
      >
        <Trash2 aria-hidden />
        휴지통으로 이동
      </Button>
      {target && (
        <TrashDialog
          action="move"
          name={`선택한 ${formatNumber(target.length)}개 항목`}
          open
          onOpenChange={(open) => {
            if (!open) setTarget(null)
          }}
          onConfirm={async () => {
            const outcome = await moveManyItems(target)
            if (outcome === "done") {
              selection.stop()
              requestAnimationFrame(() => focusRef.current?.focus())
            }
            return outcome !== "failed"
          }}
          triggerRef={triggerRef}
        >
          {contentsLabel(target)}을 휴지통으로 이동합니다.
          {target.some((item) => "quotes" in item) && (
            <span className="mt-1 block">
              폴더는 안에 있는 문서까지 함께 이동합니다.
            </span>
          )}
          {unmatched > 0 && (
            <span className="mt-1 block font-medium text-destructive">
              검색어와 맞지 않는 문서 {formatNumber(unmatched)}건도 폴더와 함께
              이동합니다.
            </span>
          )}
          <span className="mt-1 block">
            {RETENTION_DAYS}일 동안 복원할 수 있으며 이후 자동으로 영구
            삭제됩니다. 이 브라우저에만 보관된 수정 내용은 이동할 때 지워집니다.
          </span>
        </TrashDialog>
      )}
    </SelectionBar>
  )
}
