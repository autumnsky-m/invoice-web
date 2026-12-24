import "server-only"
import { z } from "zod"
import { calculatePlan } from "@/lib/quote/calculate"
import type { QuoteListRow } from "@/lib/quote/types"
import {
  quoteItemSchema,
  quoteSchema,
  quoteStatusSchema,
} from "@/lib/validations/quote"

export const revision = z.int().positive()
export const failure = { ok: false, reason: "failed" } as const

export const saved = z.object({
  ok: z.literal(true),
  revision,
  updatedAt: z.iso.datetime({ offset: true }).transform(isoTime),
})
export function isoTime(value: string) {
  return new Date(value).toISOString()
}

export function parseQuote(data: unknown) {
  const {
    revision: version,
    supplierImageIds,
    ...fields
  } = z.looseObject({ revision, supplierImageIds: z.unknown() }).parse(data)
  // 작성자 참조는 DB에만 남깁니다. 회원용 조회에는 작성자 ID가 없습니다.
  const quote = quoteSchema.parse({
    ...fields,
    authorId: null,
    trashBatchId: null,
    supplierImageIds: supplierImageIds ?? undefined,
  })
  return {
    ...quote,
    revision: version,
    createdAt: isoTime(quote.createdAt),
    updatedAt: isoTime(quote.updatedAt),
  }
}

const summary = z.object({
  id: z.uuid(),
  title: z.string(),
  clientName: z.string(),
  issueDate: z.iso.date(),
  status: quoteStatusSchema,
  documentNumber: z.string().nullable(),
  alias: z.string().nullable(),
  isCopy: z.boolean(),
  managementRate: z.number(),
  profitRate: z.number(),
  roundingUnit: z.number(),
  items: z.array(
    quoteItemSchema.pick({
      position: true,
      quantity: true,
      days: true,
      unitPrice: true,
      manualAmount: true,
      excluded: true,
    })
  ),
})

// 프로젝트와 휴지통 모두 첫 안만 계산합니다. 그룹별 표시는 필요하지 않습니다.
export function listRow(data: unknown): QuoteListRow {
  const row = summary.parse(data)
  const {
    id,
    title,
    clientName,
    issueDate,
    status,
    documentNumber,
    alias,
    isCopy,
  } = row
  const amounts = calculatePlan(
    row.items.map((item) => ({
      ...item,
      id: String(item.position),
      name: "",
      category: "",
      description: "",
      note: "",
    })),
    row
  )
  if (amounts.error) throw new Error("견적 합계를 확인할 수 없습니다.")
  return {
    id,
    title,
    clientName,
    issueDate,
    status,
    documentNumber,
    total: amounts.total,
    ...(alias && { alias }),
    ...(isCopy && { isCopy }),
  }
}

export async function pages<T>(
  get: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: unknown }>
) {
  const rows: T[] = []
  const size = 100
  for (;;) {
    const { data, error } = await get(rows.length, rows.length + size - 1)
    if (error || !data) throw new Error("목록 조회에 실패했습니다.")
    rows.push(...data)
    if (data.length < size) return rows
  }
}
