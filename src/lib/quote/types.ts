import type { Quote, QuoteItem, Supplier } from "@/lib/validations/quote"

/** 견적 목록에 표시하는 값과 작성 화면으로 이동할 ID만 전달합니다. */
export type QuoteListRow = Pick<
  Quote,
  "id" | "title" | "clientName" | "status" | "documentNumber" | "issueDate"
> & { total: number; alias?: string }

export type ProjectFolder = {
  name: string
  quotes: QuoteListRow[]
  latestIssueDate: string | null
  manual: boolean
}

/** 작성 중인 숫자 칸에서 빈칸과 0을 구별합니다. */
export type QuoteFormValues = Pick<
  Quote,
  | "title"
  | "clientName"
  | "eventPeriod"
  | "venue"
  | "paymentTerms"
  | "issueDate"
  | "notice"
  | "plans"
> & {
  validDays: number | null
  managementRate: number | null
  profitRate: number | null
  roundingUnit: number | null
}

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
  | "validDays"
  | "managementRate"
  | "profitRate"
  | "notice"
> & {
  documentNumber: string
  expiresOn: string
  isExpired: boolean
  supplier: Supplier
  plans: {
    name: string
    items: CustomerItem[]
    amounts: Omit<PlanAmounts, "itemAmounts">
  }[]
}

export type SaveResult =
  | { ok: true }
  | {
      ok: false
      reason: "missing"
      fields: { path: string; label: string }[]
    }
  | { ok: false; reason: "failed" }

export type PublishResult = SaveResult & {
  documentNumber?: string
  shareToken?: string
}
