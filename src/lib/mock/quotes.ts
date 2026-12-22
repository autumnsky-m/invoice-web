// Phase 1 화면 확인용 가상 견적입니다. Phase 2에서 삭제합니다.

import type { QuoteFormValues } from "@/lib/quote/types"
import type { Quote, QuoteItem, QuotePlan } from "@/lib/validations/quote"

const defaults = {
  status: "draft",
  documentNumber: null,
  shareToken: null,
  title: "",
  clientName: "",
  eventPeriod: "",
  venue: "",
  paymentTerms: "",
  issueDate: "2026-12-22",
  validDays: 7,
  managementRate: 0,
  profitRate: 0.1,
  roundingUnit: 1,
  notice: "※ 상기 견적은 행사 내용에 따라 변경될 수 있습니다.",
  authorId: "mock-operator",
  createdAt: "2026-12-22T01:00:00.000Z",
  updatedAt: "2026-12-22T02:00:00.000Z",
} satisfies Omit<Quote, "id" | "plans">

type SampleItem = Pick<QuoteItem, "category" | "name" | "unitPrice"> &
  Partial<
    Pick<QuoteItem, "description" | "quantity" | "days" | "excluded" | "note">
  >

// 견적마다 안과 품목의 ID를 구별하고 화면에 보이는 순서대로 배치합니다.
function samplePlan(id: string, items: SampleItem[], position = 0): QuotePlan {
  return {
    id,
    name: `${position + 1}안`,
    position,
    items: items.map((item, index) => ({
      id: `${id}-${index + 1}`,
      position: index,
      description: "",
      quantity: 1,
      days: 1,
      excluded: false,
      note: "",
      ...item,
    })),
  }
}

const eventDetails = {
  clientName: "예시문화재단",
  eventPeriod: "2027. 01. 16. ~ 2027. 01. 17.",
  venue: "가상전시관 1층 기획홀",
  paymentTerms: "행사 종료 후 14일 이내 계좌이체",
}

const staff = {
  category: "운영 인력",
  name: "현장 운영",
  description: "관람객 안내 및 체험 진행",
  unitPrice: 100_000,
  days: 1.5,
}

const signage = {
  category: "제작물",
  name: "안내 사인",
  description: "입구 및 동선 안내판",
  unitPrice: 200_000,
}

const longPlan = samplePlan(
  "long-1",
  Array.from({ length: 30 }, (_, index) => ({
    category: ["현장 안내", "체험 부스", "행사 홍보물"][Math.floor(index / 10)],
    name: ["동선 안내판", "체험 부스 안내판", "홍보 배너"][
      Math.floor(index / 10)
    ],
    description: `${index + 1}번 부스`,
    unitPrice: 10_000,
  }))
)

export const mockQuotes: Quote[] = [
  {
    ...defaults,
    id: "new",
    plans: [samplePlan("new-1", [])],
  },
  {
    ...defaults,
    ...eventDetails,
    id: "draft",
    title: "겨울빛 체험전 현장 운영",
    managementRate: 0.05,
    roundingUnit: 10_000,
    plans: [
      samplePlan("draft-1", [
        { ...staff, quantity: 2 },
        signage,
        {
          ...staff,
          description: "입장 관리",
          quantity: null,
          note: "인원 협의 중",
        },
        {
          ...staff,
          description: "사전 준비",
          days: null,
          note: "일정 협의 중",
        },
        {
          ...signage,
          description: "무대 배너",
          excluded: true,
          note: "별도 발주",
        },
        {
          ...signage,
          description: "방향 표시 스티커",
          unitPrice: 0,
          note: "무상 제공",
        },
        { ...signage, name: "추가 안내판", quantity: 0 },
      ]),
      samplePlan(
        "draft-2",
        [
          { ...staff, quantity: 3 },
          { ...signage, unitPrice: 250_000, description: "야외 안내판 포함" },
        ],
        1
      ),
    ],
  },
  {
    ...defaults,
    ...eventDetails,
    id: "published",
    title: "겨울 정원 전시 안내 인력 운영",
    status: "published",
    documentNumber: "S-miles : 20261222_01",
    shareToken: "a1".repeat(24),
    plans: [samplePlan("published-1", [{ ...staff, quantity: 2 }])],
  },
  {
    ...defaults,
    ...eventDetails,
    id: "cancelled",
    title: "어린이 미술전 안내물 제작",
    documentNumber: "S-miles : 20261222_02",
    shareToken: "b2".repeat(24),
    plans: [samplePlan("cancelled-1", [signage])],
  },
  {
    ...defaults,
    id: "save-failed",
    issueDate: "2026-12-19",
    title: "공예 박람회 안내물 제작",
    clientName: "예시공예협회",
    plans: [samplePlan("save-failed-1", [signage])],
  },
  {
    ...defaults,
    id: "restorable",
    issueDate: "2026-12-21",
    title: "봄맞이 독서전 안내물 제작",
    clientName: "가상시 예시도서관",
    plans: [samplePlan("restorable-1", [signage])],
  },
  {
    ...defaults,
    id: "long",
    issueDate: "2026-12-20",
    title: "체험 박람회 부스별 안내판 제작",
    clientName: "가상시 예시교육원",
    plans: [longPlan],
  },
]

/** 임시저장 안내에서 불러올 예시입니다. 브라우저나 서버에 기록하지 않습니다. */
export function getRestorableValues(
  id: string,
  values: QuoteFormValues
): QuoteFormValues | null {
  if (id !== "restorable") return null
  return {
    ...values,
    title: "봄맞이 독서전 안내물 및 배너 제작",
    plans: [
      samplePlan("restorable-1", [
        { ...signage, quantity: 2 },
        {
          ...signage,
          name: "홍보 배너",
          description: "야외 출입구용",
          unitPrice: 80_000,
        },
      ]),
    ],
  }
}
