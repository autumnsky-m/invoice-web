import "server-only"

import {
  calculatePlan,
  type CalculationConditions,
} from "@/lib/quote/calculate"
import type { CustomerQuote } from "@/lib/quote/types"
import type { SupplierImages } from "@/lib/supplier-images"
import { quoteValidity } from "@/lib/quote/validity"
import {
  supplierSchema,
  type Quote,
  type QuotePlan,
} from "@/lib/validations/quote"

export type CustomerQuoteResult =
  | { kind: "ok"; quote: CustomerQuote }
  | { kind: "notFound" }
  | { kind: "error" }

function customerPlan(
  plan: Pick<QuotePlan, "name" | "items">,
  conditions: CalculationConditions
): CustomerQuote["plans"][number] {
  const amounts = calculatePlan(plan.items, conditions)
  if (amounts.error) throw new Error("견적 금액을 계산할 수 없습니다.")
  return {
    name: plan.name,
    items: plan.items.map((item) => ({
      category: item.category,
      continuesItem: item.continuesItem ?? false,
      name: item.name,
      description: item.description,
      quantity: item.quantity,
      days: item.days,
      unitPrice: item.unitPrice,
      excluded: item.excluded,
      note: item.note,
      amount: amounts.itemAmounts[item.id],
    })),
    amounts: {
      categorySubtotals: amounts.categorySubtotals,
      subtotal: amounts.subtotal,
      managementFee: amounts.managementFee,
      profit: amounts.profit,
      total: amounts.total,
    },
  }
}

// 저장소에서 검증한 발행본 중 고객에게 표시할 필드만 선택합니다.
export function customerQuoteForToken(
  quotes: readonly Quote[],
  token: string,
  now: Date,
  loadImages: (ids: Quote["supplierImageIds"]) => SupplierImages
): CustomerQuoteResult {
  const quote = quotes.find(
    (entry) =>
      entry.shareToken === token &&
      entry.status === "published" &&
      entry.trashBatchId === null
  )
  if (!quote) return { kind: "notFound" }
  if (!quote.documentNumber || !quote.supplierSnapshot) return { kind: "error" }
  return {
    kind: "ok",
    quote: {
      documentNumber: quote.documentNumber,
      title: quote.title,
      clientName: quote.clientName,
      eventPeriod: quote.eventPeriod,
      venue: quote.venue,
      paymentTerms: quote.paymentTerms,
      issueDate: quote.issueDate,
      validDays: quote.validDays,
      ...quoteValidity(quote.issueDate, quote.validDays, now),
      managementRate: quote.managementRate,
      profitRate: quote.profitRate,
      notice: quote.notice,
      supplier: supplierSchema.parse(quote.supplierSnapshot),
      ...(quote.supplierImageIds && {
        images: loadImages(quote.supplierImageIds),
      }),
      plans: quote.plans.map((plan) => customerPlan(plan, quote)),
    },
  }
}
