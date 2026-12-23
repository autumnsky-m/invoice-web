import "server-only"

import { normalizeProjectName } from "@/lib/quote/projects"
import {
  expiresAt,
  type MoveTarget,
  type TrashResult,
  type TrashSelection,
} from "@/lib/quote/trash"
import type { StoreData } from "./schema"

const stale = { ok: false, reason: "stale" } as const
type Batch = StoreData["trashBatches"][number]

// 같은 이름의 새 폴더는 건드리지 않고 해당 이동 기록에 속한 견적만 지웁니다.
export function expireTrash(data: StoreData, now: number) {
  const expired = new Set(
    data.trashBatches
      .filter(
        (batch) => expiresAt({ deletedAt: Date.parse(batch.deletedAt) }) <= now
      )
      .map((batch) => batch.id)
  )
  if (!expired.size) return false
  data.quotes = data.quotes.filter(
    (q) => !q.trashBatchId || !expired.has(q.trashBatchId)
  )
  data.trashBatches = data.trashBatches.filter(
    (batch) => !expired.has(batch.id)
  )
  return true
}

export function moveToTrash(
  data: StoreData,
  target: MoveTarget,
  metadata: Pick<Batch, "id" | "deletedBy" | "deletedAt">
): TrashResult {
  const folderName =
    target.kind === "folder" ? normalizeProjectName(target.name) : null
  const folder = data.folders.find((entry) => entry.name === folderName)
  const manual = !!folder
  const quotes = data.quotes.filter(
    (q) =>
      q.trashBatchId === null &&
      (target.kind === "quote"
        ? q.id === target.id
        : normalizeProjectName(q.title) === folderName)
  )
  if (folderName === "" || (!quotes.length && !manual)) return stale
  if (quotes.some((q) => q.status === "published"))
    return { ok: false, reason: "published" }

  // 확인 창을 연 뒤 다른 탭에서 폴더나 견적이 달라졌다면 다시 확인받습니다.
  if (target.kind === "folder") {
    const confirmed = new Set(target.quoteIds)
    if (
      target.version !== (folder?.version ?? folder?.createdAt ?? null) ||
      confirmed.size !== quotes.length ||
      target.quoteIds.length !== quotes.length ||
      quotes.some((q) => !confirmed.has(q.id))
    )
      return stale
  }

  if (manual)
    data.folders = data.folders.filter((folder) => folder.name !== folderName)
  data.trashBatches.unshift({ ...metadata, folderName, manual })
  for (const quote of quotes) quote.trashBatchId = metadata.id
  return { ok: true, batchId: metadata.id, quoteIds: quotes.map((q) => q.id) }
}

export function resolveTrash(
  data: StoreData,
  selection: TrashSelection,
  action: "restore" | "purge",
  date: Date
): TrashResult {
  const batch = data.trashBatches.find((b) => b.id === selection.batchId)
  if (!batch) return stale
  const members = data.quotes.filter((q) => q.trashBatchId === batch.id)
  const whole = selection.kind === "batch"
  const selected = whole
    ? members
    : members.filter((q) => q.id === selection.quoteId)
  if (whole ? members.length !== selection.count : !selected.length)
    return stale

  const ids = new Set(selected.map((q) => q.id))
  if (action === "restore") {
    for (const quote of selected) quote.trashBatchId = null
    if (
      whole &&
      batch.manual &&
      batch.folderName &&
      !data.folders.some((folder) => folder.name === batch.folderName)
    ) {
      data.folders.unshift({
        name: batch.folderName,
        createdAt: date.toISOString(),
        version: batch.id,
      })
    }
  } else {
    data.quotes = data.quotes.filter((q) => !ids.has(q.id))
  }
  // 직접 만든 폴더는 마지막 견적을 개별 처리한 뒤에도 빈 폴더로 보관합니다.
  if (whole || (!batch.manual && selected.length === members.length))
    data.trashBatches = data.trashBatches.filter((b) => b.id !== batch.id)
  return { ok: true, batchId: batch.id, quoteIds: [...ids] }
}
