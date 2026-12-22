import { assert, describe, expect, it } from "vitest"

import { quoteSchema, supplierSchema } from "@/lib/validations/quote"

import { calculatePlan } from "@/lib/quote/calculate"
import { mockQuotes } from "./quotes"
import { mockSupplier } from "./supplier"

describe("화면 확인용 견적", () => {
  it("모든 예시와 공급자 정보가 빠짐없이 스키마를 통과한다", () => {
    expect(supplierSchema.parse(mockSupplier)).toEqual(mockSupplier)
    expect(quoteSchema.array().parse(mockQuotes)).toEqual(mockQuotes)
    expect(mockQuotes.map(({ id }) => id)).toEqual(
      expect.arrayContaining([
        "new",
        "draft",
        "published",
        "cancelled",
        "save-failed",
        "restorable",
        "long",
      ])
    )
  })

  it("새 견적은 기본값과 빈 안 하나로 시작한다", () => {
    expect(mockQuotes.find(({ id }) => id === "new")).toMatchObject({
      status: "draft",
      documentNumber: null,
      shareToken: null,
      title: "",
      clientName: "",
      validDays: 7,
      managementRate: 0,
      profitRate: 0.1,
      roundingUnit: 1,
      plans: [{ name: "1안", items: [] }],
    })
  })

  it("발행한 견적과 발행을 취소한 견적은 번호와 토큰을 갖는다", () => {
    for (const id of ["published", "cancelled"]) {
      const quote = mockQuotes.find((entry) => entry.id === id)
      expect(quote?.status).toBe(id === "published" ? "published" : "draft")
      expect(quote?.documentNumber).toMatch(/^S-miles : \d{8}_\d{2}$/)
      expect(quote?.shareToken).toMatch(/^[0-9a-f]{48}$/)
    }
  })

  it("모든 안에 금액이 있고 품목별 키와 분류별 소계가 대응한다", () => {
    for (const quote of mockQuotes) {
      for (const plan of quote.plans) {
        const { itemAmounts, categorySubtotals, subtotal, error } =
          calculatePlan(plan.items, quote)
        expect(error).toBeUndefined()
        expect(plan.items.map((item) => item.id).sort()).toEqual(
          Object.keys(itemAmounts).sort()
        )
        const categories = [...new Set(plan.items.map((item) => item.category))]
        expect(categorySubtotals.map((row) => row.category)).toEqual(categories)
        for (const { category, amount } of categorySubtotals) {
          const rows = plan.items.filter((item) => item.category === category)
          expect(
            rows.reduce((sum, item) => sum + (itemAmounts[item.id] ?? 0), 0)
          ).toBe(amount)
        }
        expect(
          categorySubtotals.reduce((sum, row) => sum + row.amount, 0)
        ).toBe(subtotal)
      }
    }
  })

  it("두 안의 계산 금액과 단가만 표시하는 행, 0원 행을 구분한다", () => {
    const draft = mockQuotes.find(({ id }) => id === "draft")
    assert.isDefined(draft, "작성 중 예시가 필요합니다")
    expect(draft.plans).toHaveLength(2)
    const [first, second] = draft.plans
    const amounts = calculatePlan(first.items, draft)
    expect(first.items).toMatchObject([
      { quantity: 2, days: 1.5 },
      { unitPrice: 200_000 },
      { quantity: null },
      { days: null },
      { excluded: true },
      { unitPrice: 0 },
      { quantity: 0 },
    ])
    expect(first.items.map((item) => amounts.itemAmounts[item.id])).toEqual([
      300_000,
      200_000,
      null,
      null,
      0,
      0,
      0,
    ])
    expect(amounts).toMatchObject({
      subtotal: 500_000,
      managementFee: 25_000,
      profit: 52_500,
      total: 570_000,
    })
    expect(calculatePlan(second.items, draft)).toMatchObject({
      subtotal: 700_000,
      managementFee: 35_000,
      profit: 73_500,
      total: 800_000,
    })
  })

  it("긴 견적은 30행 이상이며 관리비가 없는 예시다", () => {
    const quote = mockQuotes.find(({ id }) => id === "long")
    assert.isDefined(quote)
    const plan = quote.plans[0]
    assert.isDefined(plan, "품목이 많은 예시의 첫 번째 안이 필요합니다")
    expect(plan.items.length).toBeGreaterThanOrEqual(30)
    expect(calculatePlan(plan.items, quote)).toMatchObject({
      subtotal: 300_000,
      managementFee: 0,
      profit: 30_000,
      total: 330_000,
    })
  })
})
