import { formatNumber } from "@/lib/format"
import { minutesLabels } from "@/lib/minutes/labels"
import type { MinutesListRow } from "@/lib/minutes/list"

import { normalizeProjectName, quoteDisplayName } from "./projects"
import type { MoveTarget, TrashBatch, TrashSelection } from "./trash"
import type { ProjectFolder, QuoteListRow } from "./types"

/** 목록에서 휴지통으로 옮길 수 있는 항목 */
export type Movable = ProjectFolder | QuoteListRow | MinutesListRow

export const BLOCKED_HINT =
  "발행 중인 견적, 공유 중인 회의록과 이를 포함한 폴더는 선택할 수 없습니다. 먼저 발행을 취소하거나 공유를 중지해 주세요."

export function canMove(item: Movable): boolean {
  return "quotes" in item
    ? item.quotes.every(canMove) && item.minutes.every(canMove)
    : item.status !== "published" && item.status !== "shared"
}

const folderKey = (name: string) => "folder:" + name

export function selectionKey(item: Movable) {
  return "quotes" in item ? folderKey(item.name) : item.id
}

/** 문서가 든 폴더의 선택 키. 폴더를 고르면 그 안의 문서도 함께 옮깁니다. */
export function folderKeyOf(item: Movable) {
  if ("quotes" in item) return undefined
  const name = normalizeProjectName(
    "writtenOn" in item ? item.project : item.title
  )
  return name ? folderKey(name) : undefined
}

export function moveTargetOf(item: Movable): MoveTarget {
  if ("quotes" in item)
    return {
      kind: "folder",
      name: item.name,
      version: item.version ?? null,
      quoteIds: item.quotes.map((q) => q.id),
      minutesIds: item.minutes.map((m) => m.id),
    }
  return { kind: "writtenOn" in item ? "minutes" : "quote", id: item.id }
}

/** 함께 고른 폴더에 이미 들어 있는 문서는 따로 옮기지 않습니다. */
export function moveTargets(items: readonly Movable[]) {
  const keys = new Set(items.map(selectionKey))
  return items
    .filter((item) => {
      const folder = folderKeyOf(item)
      return !folder || !keys.has(folder)
    })
    .map(moveTargetOf)
}

/** 고른 폴더와 함께 옮겨지지만 검색어와 맞지 않는 문서의 수 */
export function unmatchedCount(
  items: readonly Movable[],
  matches: (row: QuoteListRow | MinutesListRow) => boolean
) {
  return items
    .flatMap((item) =>
      "quotes" in item ? [...item.quotes, ...item.minutes] : []
    )
    .filter((row) => !matches(row)).length
}

/** 확인 창에 보여 줄 실제 처리 범위. 폴더 안의 문서까지 한 번씩 셉니다. */
export function contentsLabel(
  items: readonly (
    Pick<TrashBatch, "quotes" | "minutes"> | QuoteListRow | MinutesListRow
  )[]
) {
  const quotes = new Set<string>()
  const minutes = new Set<string>()
  let folders = 0
  for (const item of items) {
    if ("quotes" in item) {
      folders++
      for (const row of item.quotes) quotes.add(row.id)
      for (const row of item.minutes) minutes.add(row.id)
    } else ("writtenOn" in item ? minutes : quotes).add(item.id)
  }
  return [
    folders > 0 && `폴더 ${formatNumber(folders)}개`,
    `견적 ${formatNumber(quotes.size)}건`,
    `회의록 ${formatNumber(minutes.size)}건`,
  ]
    .filter(Boolean)
    .join(" · ")
}

/** 휴지통의 한 줄. child가 있으면 폴더 안의 문서입니다. */
export type TrashItem = {
  batch: TrashBatch
  child?: TrashBatch["quotes"][number] | TrashBatch["minutes"][number]
}

export function trashSelectionOf({ batch, child }: TrashItem): TrashSelection {
  const batchId = batch.id
  if (child)
    return "writtenOn" in child
      ? { kind: "minutes", batchId, minutesId: child.id }
      : { kind: "quote", batchId, quoteId: child.id }
  return {
    kind: "batch",
    batchId,
    count: batch.quotes.length + batch.minutes.length,
    minutesIds: batch.minutes.map((m) => m.id),
  }
}

/** 휴지통의 한 줄이 가리키는 대상. 폴더는 묶음 전체입니다. */
export function trashContentOf({ batch, child }: TrashItem) {
  return child ?? (batch.folder ? batch : (batch.quotes[0] ?? batch.minutes[0]))
}

/** 휴지통의 한 줄에 쓰는 이름 */
export function trashNameOf({ batch, child }: TrashItem) {
  if (!child && batch.folder) return batch.folder
  const row = child ?? batch.quotes[0] ?? batch.minutes[0]
  return "writtenOn" in row
    ? row.title || minutesLabels.untitled
    : quoteDisplayName(row)
}

/** 확인 창에는 앞의 몇 개만 적습니다. */
export function namesLabel(names: readonly string[]) {
  const rest = names.length - 3
  const head = names.slice(0, 3).join(", ")
  return rest > 0 ? `${head} 외 ${formatNumber(rest)}개` : head
}
