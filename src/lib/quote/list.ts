import { calculatePlan } from "@/lib/quote/calculate"
import type { QuoteFormValues, QuoteListRow } from "@/lib/quote/types"
import type { Quote } from "@/lib/validations/quote"

export function toQuoteListRow(
  quote: Pick<Quote, "id" | "status" | "documentNumber"> & QuoteFormValues
): QuoteListRow {
  const { id, title, clientName, status, documentNumber, issueDate } = quote
  return {
    id,
    title,
    clientName,
    status,
    documentNumber,
    total: calculatePlan(quote.plans[0]?.items ?? [], quote).total,
    issueDate,
  }
}

// 미리보기 주소에 원본 예시 ID와 이 탭에서 만든 순번, UUID를 함께 둡니다.
const previewPattern =
  /^([a-z0-9]+(?:-[a-z0-9]+)*)~([1-9]\d*)-([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/

export function parsePreviewId(id: string) {
  const match = previewPattern.exec(id)
  if (!match) return null
  const [, sourceId, rawSequence, uuid] = match
  const sequence = Number(rawSequence)
  return Number.isSafeInteger(sequence) ? { sourceId, sequence, uuid } : null
}

export function resolvePreviewId(id: string): string | null {
  return parsePreviewId(id)?.sourceId ?? null
}

export function createPreviewId(sourceId: string, sequence: number): string {
  const originalId = resolvePreviewId(sourceId) ?? sourceId
  return `${originalId}~${sequence}-${crypto.randomUUID()}`
}
