import { toast } from "sonner"

import { clearQuoteDrafts } from "@/hooks/use-quote-draft"
import type { TrashResult, TrashSelection } from "@/lib/quote/trash"
import type { ProjectFolder, QuoteListRow } from "@/lib/quote/types"
import {
  moveToTrashAction,
  purgeAction,
  restoreAction,
} from "@/lib/quote-store/actions"

function reportFailure(result: Exclude<TrashResult, { ok: true }> | null) {
  if (result?.reason === "published")
    toast.error("발행 중인 견적이 있습니다. 먼저 발행을 취소해 주세요.")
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
  const result = await request(selection).catch(() => null)
  if (!result?.ok) return reportFailure(result)
  toast.dismiss(result.batchId)
  if (action === "purge") clearQuoteDrafts(result.quoteIds)
  toast.success(
    action === "restore" ? "프로젝트에 복원했습니다." : "영구 삭제했습니다."
  )
  return true
}

export async function moveProjectItem(target: ProjectFolder | QuoteListRow) {
  const result = await moveToTrashAction(
    "quotes" in target
      ? {
          kind: "folder",
          name: target.name,
          version: target.version ?? null,
          quoteIds: target.quotes.map((q) => q.id),
        }
      : { kind: "quote", id: target.id }
  ).catch(() => null)
  if (!result?.ok) return reportFailure(result)
  const { batchId, quoteIds } = result
  clearQuoteDrafts(quoteIds)
  toast.success("휴지통으로 이동했습니다.", {
    id: batchId,
    action: {
      label: "실행 취소",
      onClick: () => {
        void resolveTrashItem(
          { kind: "batch", batchId, count: quoteIds.length },
          "restore"
        )
      },
    },
  })
  return true
}
