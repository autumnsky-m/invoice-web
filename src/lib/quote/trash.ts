import type { Route } from "next"

import type { ProjectFolder, QuoteFormValues, QuoteListRow } from "./types"

export const DAY_MS = 24 * 60 * 60 * 1000
export const RETENTION_DAYS = 30

export type QuotePreview = {
  row: QuoteListRow
  values?: QuoteFormValues
  suggestedTitle?: string
  copiedTitle?: string
  sharePath: Route<`/q/${string}`> | null
}

export type TrashBatch = {
  id: string
  deletedBy: string
  deletedAt: number
  folder?: string
  manual: boolean
  quotes: { row: QuoteListRow; preview?: QuotePreview }[]
}

export type ProjectState = {
  changes: ReadonlyMap<string, QuotePreview | null>
  aliases: ReadonlyMap<string, string>
  manualNames: readonly string[]
  trash: TrashBatch[]
}

export function projectRows(
  quotes: QuoteListRow[],
  { changes, aliases }: Pick<ProjectState, "changes" | "aliases">
) {
  const originals = new Map(quotes.map((row) => [row.id, row]))
  const added: QuoteListRow[] = []
  for (const [id, preview] of changes) {
    if (!preview) originals.delete(id)
    else if (originals.has(id)) originals.set(id, preview.row)
    else added.push(preview.row)
  }
  return [...added.reverse(), ...originals.values()].map((row) => ({
    ...row,
    alias: aliases.get(row.id) ?? row.alias,
  }))
}

export function expiresAt(batch: TrashBatch) {
  return batch.deletedAt + RETENTION_DAYS * DAY_MS
}

// 폴더에는 검색 결과가 아닌 이동 당시의 전체 견적을 담습니다.
// null은 원본 예시까지 가리는 표시이며 영구 삭제한 뒤에도 남깁니다.
export function moveToTrash(
  state: ProjectState,
  target: ProjectFolder | QuoteListRow,
  metadata: Pick<TrashBatch, "id" | "deletedBy" | "deletedAt">
): ProjectState {
  const folder = "quotes" in target ? target : undefined
  const rows = "quotes" in target ? target.quotes : [target]
  if (folder?.manual && !state.manualNames.includes(folder.name)) return state
  if (!folder?.manual && !rows.length) return state

  const changes = new Map(state.changes)
  const quotes: TrashBatch["quotes"] = []
  for (const row of rows) {
    const preview = changes.get(row.id)
    if (
      preview === null ||
      row.status === "published" ||
      preview?.row.status === "published"
    )
      return state
    quotes.push({ row, preview })
    changes.set(row.id, null)
  }
  const batch = {
    ...metadata,
    quotes,
    folder: folder?.name,
    manual: folder?.manual ?? false,
  }
  return {
    ...state,
    changes,
    manualNames: folder?.manual
      ? state.manualNames.filter((name) => name !== folder.name)
      : state.manualNames,
    trash: [batch, ...state.trash],
  }
}

export function expireTrash(state: ProjectState, now: number): ProjectState {
  const expired = state.trash.filter((batch) => expiresAt(batch) <= now)
  if (!expired.length) return state
  const aliases = new Map(state.aliases)
  for (const batch of expired) {
    for (const { row } of batch.quotes) aliases.delete(row.id)
  }
  return {
    ...state,
    aliases,
    trash: state.trash.filter((batch) => expiresAt(batch) > now),
  }
}

// 같은 이름의 새 폴더나 다시 이동한 견적에는 예전 버튼이 영향을 주지 않습니다.
export function resolveTrash(
  state: ProjectState,
  batchId: string,
  action: "restore" | "purge",
  now: number,
  quoteId?: string
): ProjectState {
  const current = expireTrash(state, now)
  const batch = current.trash.find((entry) => entry.id === batchId)
  if (!batch) return current
  const selected =
    quoteId === undefined
      ? batch.quotes
      : batch.quotes.filter(({ row }) => row.id === quoteId)
  if (quoteId !== undefined && !selected.length) return current

  const changes = new Map(current.changes)
  const aliases = new Map(current.aliases)
  for (const { row, preview } of selected) {
    if (action === "purge") aliases.delete(row.id)
    else if (preview) changes.set(row.id, preview)
    else changes.delete(row.id)
  }

  let manualNames = current.manualNames
  if (
    action === "restore" &&
    quoteId === undefined &&
    batch.manual &&
    batch.folder &&
    !manualNames.includes(batch.folder)
  ) {
    manualNames = [batch.folder, ...manualNames]
  }
  const remaining =
    quoteId === undefined
      ? []
      : batch.quotes.filter(({ row }) => row.id !== quoteId)
  const keepFolder =
    quoteId !== undefined && (batch.manual || remaining.length > 0)
  const trash = keepFolder
    ? current.trash.map((entry) =>
        entry === batch ? { ...entry, quotes: remaining } : entry
      )
    : current.trash.filter((entry) => entry !== batch)
  return { changes, aliases, manualNames, trash }
}
