import { actionFallback } from "@/lib/action-fallback"
import { clearMinutesDrafts } from "@/hooks/use-minutes-draft"
import type { MinutesListRow } from "@/lib/minutes/list"
import { toast } from "sonner"

import { clearQuoteDrafts } from "@/hooks/use-quote-draft"
import { formatNumber } from "@/lib/format"
import { moveTargetOf, moveTargets, type Movable } from "@/lib/quote/selection"
import type { TrashResult, TrashSelection } from "@/lib/quote/trash"
import type { ProjectFolder, QuoteListRow } from "@/lib/quote/types"
import {
  moveManyToTrashAction,
  moveToTrashAction,
  purgeAction,
  resolveManyTrashAction,
  restoreAction,
} from "@/lib/quote-store/actions"

function reportFailure(result: Exclude<TrashResult, { ok: true }> | null) {
  if (result?.reason === "published")
    toast.error("발행 중인 견적이 있습니다. 먼저 발행을 취소해 주세요.")
  else if (result?.reason === "shared")
    toast.error("공유 중인 회의록이 있습니다. 먼저 공유를 중지해 주세요.")
  else if (result?.reason === "stale")
    toast.info(
      "항목이 변경되었거나 보관 기간이 지났습니다. 목록을 다시 확인해 주세요."
    )
  else toast.error("처리하지 못했습니다. 다시 시도해 주세요.")
  return false
}

export async function resolveTrashItem(
  selection: TrashSelection,
  action: "restore" | "purge"
) {
  const request = action === "restore" ? restoreAction : purgeAction
  const result = await request(selection).catch(actionFallback(null))
  if (!result?.ok) return reportFailure(result)
  toast.dismiss(result.batchId)
  if (action === "purge") {
    clearQuoteDrafts(result.quoteIds)
    clearMinutesDrafts(result.minutesIds)
  }
  toast.success(action === "restore" ? "복원했습니다." : "영구 삭제했습니다.")
  return true
}

/** partial은 일부만 처리된 경우입니다. 남은 항목은 선택된 채 둡니다. */
export type BulkOutcome = "done" | "partial" | "failed"

type Moved = Extract<TrashResult, { ok: true }>

function report(
  results: TrashResult[],
  message: (done: Moved[]) => void
): BulkOutcome {
  const done = results.filter((result) => result.ok)
  const failures = results.length - done.length
  if (!done.length) {
    // 해결 방법을 안내할 수 있는 이유를 먼저 알립니다.
    const failed = results.filter((result) => !result.ok)
    reportFailure(
      failed.find(
        (result) => result.reason === "published" || result.reason === "shared"
      ) ??
        failed[0] ??
        null
    )
    return "failed"
  }
  message(done)
  if (!failures) return "done"
  const reasons = new Set(
    results.flatMap((result) => (result.ok ? [] : [result.reason]))
  )
  toast.error(
    `${formatNumber(failures)}개는 처리하지 못했습니다. ` +
      (reasons.has("published")
        ? "발행 중인 견적은 먼저 발행을 취소해 주세요."
        : reasons.has("shared")
          ? "공유 중인 회의록은 먼저 공유를 중지해 주세요."
          : "목록을 다시 확인해 주세요.")
  )
  return "partial"
}

export async function resolveManyTrashItems(
  selections: TrashSelection[],
  action: "restore" | "purge",
  /** 모두 성공했을 때 알릴 건수. 실행 취소는 옮길 때 고른 수를 씁니다. */
  total = selections.length
): Promise<BulkOutcome> {
  const results = await resolveManyTrashAction(selections, action).catch(
    actionFallback(null)
  )
  if (!results) {
    reportFailure(null)
    return "failed"
  }
  return report(results, (done) => {
    for (const result of done) toast.dismiss(result.batchId)
    if (action === "purge") {
      clearQuoteDrafts(done.flatMap((result) => result.quoteIds))
      clearMinutesDrafts(done.flatMap((result) => result.minutesIds))
    }
    const count = formatNumber(
      done.length === results.length ? total : done.length
    )
    toast.success(
      action === "restore"
        ? `${count}개를 복원했습니다.`
        : `${count}개를 영구 삭제했습니다.`
    )
  })
}

export async function moveManyItems(
  items: readonly Movable[]
): Promise<BulkOutcome> {
  const results = await moveManyToTrashAction(moveTargets(items)).catch(
    actionFallback(null)
  )
  if (!results) {
    reportFailure(null)
    return "failed"
  }
  return report(results, (done) => {
    clearMinutesDrafts(done.flatMap((result) => result.minutesIds))
    clearQuoteDrafts(done.flatMap((result) => result.quoteIds))
    // 폴더와 함께 옮긴 문서도 고른 항목이므로, 모두 성공하면 고른 수로 알립니다.
    const count = done.length === results.length ? items.length : done.length
    toast.success(`${formatNumber(count)}개를 휴지통으로 이동했습니다.`, {
      id: done[0].batchId,
      action: {
        label: "실행 취소",
        onClick: () => {
          void resolveManyTrashItems(
            done.map(({ batchId, quoteIds, minutesIds }) => ({
              kind: "batch",
              batchId,
              count: quoteIds.length + minutesIds.length,
            })),
            "restore",
            count
          )
        },
      },
    })
  })
}

export async function moveProjectItem(
  target: ProjectFolder | QuoteListRow | MinutesListRow
) {
  const result = await moveToTrashAction(moveTargetOf(target)).catch(
    actionFallback(null)
  )
  if (!result?.ok) return reportFailure(result)
  const { batchId, quoteIds, minutesIds } = result
  clearMinutesDrafts(minutesIds)
  clearQuoteDrafts(quoteIds)
  toast.success("휴지통으로 이동했습니다.", {
    id: batchId,
    action: {
      label: "실행 취소",
      onClick: () => {
        void resolveTrashItem(
          {
            kind: "batch",
            batchId,
            count: quoteIds.length + minutesIds.length,
          },
          "restore"
        )
      },
    },
  })
  return true
}
