// 고객 화면 확인용 가상 견적입니다. 실제 링크 조회와 만료 판정은 Task 016에서 연결합니다.
import "server-only"

import {
  calculatePlan,
  type CalculationConditions,
} from "@/lib/quote/calculate"
import type { CustomerQuote } from "@/lib/quote/types"
import type { QuoteItem, QuotePlan } from "@/lib/validations/quote"

import { mockQuotes } from "./quotes"
import { mockSupplier } from "./supplier"

type PreviewItem = Pick<
  QuoteItem,
  "category" | "name" | "description" | "quantity" | "unitPrice"
> &
  Partial<Pick<QuoteItem, "days" | "excluded" | "note">>

function previewPlan(expanded: boolean) {
  const rows: PreviewItem[] = [
    {
      category: "운영 인력",
      name: "운영 스태프",
      description: "체험 키트 배부 및 참여 안내",
      quantity: expanded ? 6 : 4,
      days: 2,
      unitPrice: 150_000,
      note: "1일 8시간",
    },
    {
      category: "운영 인력",
      name: "운영 스태프",
      description: "입장 대기열 및 동선 관리",
      quantity: 2,
      days: 2,
      unitPrice: 150_000,
    },
    {
      category: "운영 인력",
      name: "현장 총괄",
      description: "프로그램 진행 및 안전 관리",
      quantity: 1,
      days: 2,
      unitPrice: 300_000,
    },
    {
      category: "공간 연출",
      name: "체험 부스",
      description: "캐노피와 테이블 설치 및 철거",
      quantity: expanded ? 3 : 2,
      unitPrice: 400_000,
      note: "3 × 3 m",
    },
    {
      category: "공간 연출",
      name: "안내 사인",
      description: "프로그램 안내 배너",
      quantity: expanded ? 6 : 4,
      unitPrice: 50_000,
    },
    {
      category: "공간 연출",
      name: "안내 사인",
      description: "바닥 동선 유도 스티커",
      quantity: expanded ? 15 : 10,
      unitPrice: 0,
      note: "무상 제공",
    },
    {
      category: "체험 운영",
      name: "체험 키트",
      description: "미니 화분 만들기 세트",
      quantity: expanded ? 300 : 200,
      unitPrice: 8_000,
      note: expanded ? "하루 150세트" : "하루 100세트",
    },
    {
      category: "체험 운영",
      name: "체험 키트",
      description: "추가 제작 단가",
      quantity: null,
      unitPrice: 8_000,
      note: "수량 협의",
    },
    {
      category: "체험 운영",
      name: "기록 촬영",
      description: "행사 현장 사진 촬영",
      quantity: 1,
      days: 2,
      unitPrice: 250_000,
      excluded: !expanded,
      note: expanded ? "보정본 포함" : "선택 사항",
    },
  ]

  return {
    name: expanded ? "확장안" : "기본안",
    items: rows.map((item, position) => ({
      id: `preview-${expanded ? 2 : 1}-${position}`,
      position,
      days: 1,
      excluded: false,
      note: "",
      ...item,
    })),
  }
}

function findExample(token: string) {
  if (token === "error") throw new Error("견적서를 불러올 수 없습니다.")
  if (token === "demo" || token === "expired") {
    const expired = token === "expired"
    return {
      documentNumber: expired
        ? "S-miles : 20261201_01"
        : "S-miles : 20261222_03",
      title: "겨울빛 정원 페스타 체험 부스 운영",
      clientName: "예시문화재단",
      eventPeriod: "2027. 01. 16. ~ 2027. 01. 17.",
      venue: "가상시 한빛정원 중앙광장",
      paymentTerms: "행사 종료 후 14일 이내 계좌이체",
      issueDate: expired ? "2026-12-01" : "2026-12-22",
      validDays: 7,
      managementRate: 0.05,
      profitRate: 0.1,
      roundingUnit: 1,
      notice:
        "체험 키트 추가 제작은 행사 7일 전까지 요청해 주세요. 추가 수량은 협의 후 별도로 정산합니다.",
      plans: [previewPlan(false), previewPlan(true)],
    }
  }
  return mockQuotes.find(
    (quote) =>
      quote.status === "published" &&
      (token === "single" || token === quote.shareToken)
  )
}

function customerPlan(
  plan: Pick<QuotePlan, "name" | "items">,
  conditions: CalculationConditions
): CustomerQuote["plans"][number] {
  const amounts = calculatePlan(plan.items, conditions)
  return {
    name: plan.name,
    items: plan.items.map((item) => ({
      category: item.category,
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

export function getMockCustomerQuote(token: string): CustomerQuote | null {
  const quote = findExample(token)
  if (!quote?.documentNumber) return null

  // 작성자, 별칭, 내부 ID, 공유 정보가 고객 화면으로 넘어가지 않게 표시할 값만 고릅니다.
  return {
    documentNumber: quote.documentNumber,
    title: quote.title,
    clientName: quote.clientName,
    eventPeriod: quote.eventPeriod,
    venue: quote.venue,
    paymentTerms: quote.paymentTerms,
    issueDate: quote.issueDate,
    validDays: quote.validDays,
    expiresOn: token === "expired" ? "2026-12-08" : "2026-12-29",
    isExpired: token === "expired",
    managementRate: quote.managementRate,
    profitRate: quote.profitRate,
    notice: quote.notice,
    supplier: {
      businessNumber: mockSupplier.businessNumber,
      companyName: mockSupplier.companyName,
      representative: mockSupplier.representative,
      address: mockSupplier.address,
      businessType: mockSupplier.businessType,
      businessItem: mockSupplier.businessItem,
      phone: mockSupplier.phone,
      fax: mockSupplier.fax,
    },
    plans: quote.plans.map((plan) => customerPlan(plan, quote)),
  }
}
