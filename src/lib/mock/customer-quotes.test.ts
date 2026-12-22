import { assert, describe, expect, it, vi } from "vitest"

import { getMockCustomerQuote } from "./customer-quotes"
import { mockQuotes } from "./quotes"

// Next.js가 처리하는 서버 모듈 표식을 Node 단위 테스트에서만 대체합니다.
vi.mock("server-only", () => ({}))

function example(token: string) {
  const quote = getMockCustomerQuote(token)
  assert.isNotNull(quote)
  return quote
}

describe("고객 견적서 예시", () => {
  it("기본안과 확장안의 품목, 구분별 소계, 관리비와 기업이윤을 구분한다", () => {
    const { plans } = example("demo")
    expect(plans.map(({ name }) => name)).toEqual(["기본안", "확장안"])
    const [basic, expanded] = plans
    expect(basic.amounts).toEqual({
      categorySubtotals: [
        { category: "운영 인력", amount: 2_400_000 },
        { category: "공간 연출", amount: 1_000_000 },
        { category: "체험 운영", amount: 1_600_000 },
      ],
      subtotal: 5_000_000,
      managementFee: 250_000,
      profit: 525_000,
      total: 5_775_000,
    })
    expect(expanded.amounts).toMatchObject({
      subtotal: 7_400_000,
      managementFee: 370_000,
      profit: 777_000,
      total: 8_547_000,
    })
    expect(basic.items[0].name).toBe(basic.items[1].name)
    expect(basic.items[1].name).not.toBe(basic.items[2].name)
    expect(basic.items[0].amount).toBe(1_200_000)
    expect(expanded.items[0].amount).toBe(1_800_000)
  })

  it("합계 제외, 단가만 표시, 무상 제공을 서로 구분한다", () => {
    const [basic, expanded] = example("demo").plans
    expect(basic.items.find((item) => item.excluded)).toMatchObject({
      unitPrice: 250_000,
      amount: 0,
    })
    expect(
      expanded.items.find((item) => item.name === "기록 촬영")
    ).toMatchObject({
      excluded: false,
      amount: 500_000,
    })
    expect(basic.items.find((item) => item.quantity === null)).toMatchObject({
      unitPrice: 8_000,
      amount: null,
    })
    expect(basic.items.find((item) => item.unitPrice === 0)).toMatchObject({
      excluded: false,
      amount: 0,
    })
  })

  it("만료 예시에서도 두 안의 전체 내용을 유지한다", () => {
    const demo = example("demo")
    const expired = example("expired")
    expect(demo).toMatchObject({ isExpired: false, expiresOn: "2026-12-29" })
    expect(expired).toMatchObject({ isExpired: true, expiresOn: "2026-12-08" })
    expect(expired.plans).toEqual(demo.plans)
  })

  it("기존 발행 예시의 공유 주소와 단일안 예시가 같은 견적서를 반환한다", () => {
    const original = mockQuotes.find(({ id }) => id === "published")
    assert(original?.shareToken)
    const single = example("single")
    expect(example(original.shareToken)).toEqual(single)
    expect(single.documentNumber).toBe(original.documentNumber)
    expect(single.plans).toHaveLength(1)
    expect(single.plans[0].amounts).toMatchObject({
      managementFee: 0,
      total: 330_000,
    })
  })

  it("알 수 없거나 취소된 링크는 비워 두고 오류 예시만 예외를 던진다", () => {
    const cancelled = mockQuotes.find(({ id }) => id === "cancelled")
    assert(cancelled?.shareToken)
    for (const token of [
      "",
      "unknown",
      "draft",
      "published",
      cancelled.shareToken,
    ]) {
      expect(getMockCustomerQuote(token)).toBeNull()
    }
    expect(() => getMockCustomerQuote("error")).toThrow(
      "견적서를 불러올 수 없습니다."
    )
  })

  it.each(["demo", "single", "expired"])(
    "%s에는 공개할 정보만 포함한다",
    (token) => {
      const quote = example(token)
      expect(Object.keys(quote).sort()).toEqual(
        [
          "documentNumber",
          "title",
          "clientName",
          "eventPeriod",
          "venue",
          "paymentTerms",
          "issueDate",
          "validDays",
          "expiresOn",
          "isExpired",
          "managementRate",
          "profitRate",
          "notice",
          "supplier",
          "plans",
        ].sort()
      )
      expect(Object.keys(quote.supplier).sort()).toEqual(
        [
          "businessNumber",
          "companyName",
          "representative",
          "address",
          "businessType",
          "businessItem",
          "phone",
          "fax",
        ].sort()
      )
      for (const plan of quote.plans) {
        expect(Object.keys(plan).sort()).toEqual(["amounts", "items", "name"])
        expect(Object.keys(plan.amounts).sort()).toEqual([
          "categorySubtotals",
          "managementFee",
          "profit",
          "subtotal",
          "total",
        ])
        for (const entry of plan.amounts.categorySubtotals) {
          expect(Object.keys(entry).sort()).toEqual(["amount", "category"])
        }
        for (const item of plan.items) {
          expect(Object.keys(item).sort()).toEqual([
            "amount",
            "category",
            "days",
            "description",
            "excluded",
            "name",
            "note",
            "quantity",
            "unitPrice",
          ])
        }
      }
    }
  )
})
