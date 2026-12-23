import type { QuoteListRow } from "./types"

export const DAY_MS = 24 * 60 * 60 * 1000
export const RETENTION_DAYS = 30

export type TrashBatch = {
  id: string
  actor: string
  deletedAt: number
  folder?: string
  quotes: QuoteListRow[]
}

export type MoveTarget =
  | { kind: "quote"; id: string }
  | { kind: "folder"; name: string; version: string | null; quoteIds: string[] }

export type TrashSelection =
  | { kind: "batch"; batchId: string; count: number }
  | { kind: "quote"; batchId: string; quoteId: string }

export type TrashResult =
  | { ok: true; batchId: string; quoteIds: string[] }
  | { ok: false; reason: "stale" | "published" | "failed" }

export function expiresAt({ deletedAt }: { deletedAt: number }) {
  return deletedAt + RETENTION_DAYS * DAY_MS
}
