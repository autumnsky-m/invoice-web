import { randomUUID } from "node:crypto"
import type { Quote, Supplier } from "@/lib/validations/quote"

export const emptySupplier: Supplier = {
  companyName: "",
  businessNumber: "",
  address: "",
  representative: "",
  businessType: "",
  businessItem: "",
  phone: "",
  fax: "",
}

export function sampleQuote(): Quote & { revision: number } {
  return {
    id: randomUUID(),
    authorId: null,
    revision: 1,
    alias: null,
    documentNumber: null,
    title: "",
    clientName: "",
    eventPeriod: "",
    venue: "",
    paymentTerms: "",
    issueDate: "2026-12-24",
    validDays: 7,
    managementRate: 0,
    profitRate: 0.1,
    roundingUnit: 1,
    columnWidths: null,
    notice: "※ 상기 견적은 행사 내용에 따라 변경될 수 있습니다.",
    status: "draft",
    shareToken: null,
    supplierSnapshot: null,
    trashBatchId: null,
    createdAt: "2026-12-24T01:00:00.000Z",
    updatedAt: "2026-12-24T01:00:00.000Z",
    plans: [{ id: randomUUID(), name: "1안", position: 0, items: [] }],
  }
}

export function body(quote: Quote) {
  return {
    title: "가상 행사",
    clientName: "시험 기관",
    eventPeriod: "",
    venue: "",
    paymentTerms: "",
    notice: "",
    issueDate: quote.issueDate,
    validDays: 7,
    managementRate: 0,
    profitRate: 0.1,
    roundingUnit: 1,
    columnWidths: null,
    plans: [
      {
        id: quote.plans[0].id,
        name: "1안",
        position: 0,
        items: [
          {
            id: randomUUID(),
            name: "진행",
            category: "운영",
            description: "",
            quantity: 2,
            days: 1.5,
            unitPrice: 100,
            excluded: false,
            note: "",
            position: 0,
          },
        ],
      },
    ],
  }
}
