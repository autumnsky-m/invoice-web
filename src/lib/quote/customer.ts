import { calculatePlan, type CalculationConditions } from "./calculate"
import type { CustomerQuote } from "./types"
import { quoteValidity } from "./validity"
import type { SupplierImages } from "@/lib/supplier-images"
import type {
  QuoteFormValues,
  QuotePlan,
  Supplier,
} from "@/lib/validations/quote"

// 고객용 배치에 필요한 계산 결과만 전달하고 내부 식별자와 수동 입력값은 제외한다.
export function customerPlan(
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

// 저장 전 입력과 발행본에 같은 양식을 쓴다. 별칭과 내부 필드는 복사하지 않는다.
export function toCustomerQuote(
  values: QuoteFormValues,
  supplier: Supplier,
  images: SupplierImages,
  now: Date,
  documentNumber: string | null = null
): CustomerQuote {
  const { validDays, managementRate, profitRate } = values
  const issueDate = values.issueDate.trim()
  if (managementRate === null || profitRate === null)
    throw new Error("관리비율과 기업이윤율을 확인해 주세요.")
  const validity =
    issueDate && validDays !== null
      ? quoteValidity(issueDate, validDays, now)
      : { expiresOn: "", isExpired: false }
  return {
    title: values.title,
    clientName: values.clientName,
    eventPeriod: values.eventPeriod,
    venue: values.venue,
    paymentTerms: values.paymentTerms,
    notice: values.notice,
    columnWidths: values.columnWidths,
    documentNumber: documentNumber ?? "",
    issueDate,
    validDays,
    ...validity,
    managementRate,
    profitRate,
    supplier,
    images,
    plans: values.plans.map((plan) => customerPlan(plan, values)),
  }
}
