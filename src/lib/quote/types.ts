import type { MinutesListRow } from "@/lib/minutes/list"
import type { SupplierImages } from "@/lib/supplier-images"
import type { Quote, QuoteItem, Supplier } from "@/lib/validations/quote"

/** 견적 목록에 표시하는 값과 작성 화면으로 이동할 ID만 전달합니다. */
export type QuoteListRow = Pick<
  Quote,
  "id" | "title" | "clientName" | "status" | "documentNumber" | "issueDate"
> & { total: number; alias?: string; isCopy?: boolean }

export type ProjectFolder = {
  name: string
  quotes: QuoteListRow[]
  minutes: MinutesListRow[]
  latestIssueDate: string | null
  manual: boolean
  version?: string
}

export type { QuoteFormValues } from "@/lib/validations/quote"

/** 금액은 견적과 별도로 다룹니다. 단가만 표시하는 행의 금액은 null입니다. */
export type PlanAmounts = {
  itemAmounts: Record<string, number | null>
  categorySubtotals: { category: string; amount: number }[]
  subtotal: number
  managementFee: number
  profit: number
  total: number
}

// 고객에게 전달할 항목만 명시합니다. 내부 ID를 키로 쓰는 금액 맵은 넘기지 않습니다.
type CustomerItem = Pick<
  QuoteItem,
  | "category"
  | "name"
  | "continuesItem"
  | "description"
  | "quantity"
  | "days"
  | "unitPrice"
  | "excluded"
  | "note"
> & { amount: number | null }

export type CustomerQuote = Pick<
  Quote,
  | "title"
  | "clientName"
  | "eventPeriod"
  | "venue"
  | "paymentTerms"
  | "issueDate"
  | "managementRate"
  | "profitRate"
  | "notice"
  | "columnWidths"
> & {
  documentNumber: string
  // 작성 중 미리보기와 PDF에서는 비어 있을 수 있습니다.
  validDays: number | null
  expiresOn: string
  isExpired: boolean
  supplier: Supplier
  images?: SupplierImages
  plans: {
    name: string
    items: CustomerItem[]
    amounts: Omit<PlanAmounts, "itemAmounts">
  }[]
}

export type QuoteFieldIssue = { path: string; label: string; message?: string }

export type QuoteCheck =
  | { ok: true }
  | { ok: false; reason: "missing" | "invalid"; fields: QuoteFieldIssue[] }

export type SupplierState = {
  supplier: Supplier
  images: SupplierImages
  supplierRevision: number
}
export type SaveResult =
  | { ok: true; revision: number; updatedAt: string }
  | Extract<QuoteCheck, { ok: false }>
  | { ok: false; reason: "failed" | "quote_conflict" }
  | { ok: false; reason: "supplier_conflict"; latest: SupplierState }

export type CopyResult =
  | { ok: true; id: string }
  | Extract<QuoteCheck, { ok: false }>
  | { ok: false; reason: "failed" }

export type PublishResult = SaveResult & {
  documentNumber?: string
  shareToken?: string
}
