import { describe, expect, it } from "vitest"

import type { QuoteItem } from "@/lib/validations/quote"

import { calculatePlan } from "./calculate"
import { numericError } from "./numbers"

const item: QuoteItem = {
  id: "a",
  category: "제작",
  name: "안내판",
  description: "",
  quantity: 1,
  days: 1,
  unitPrice: 1_000,
  excluded: false,
  note: "",
  position: 0,
}
const base = { managementRate: 0, profitRate: 0, roundingUnit: 1 }

describe("견적 금액 계산", () => {
  it("100 × 0.29 × 171을 1원 내리지 않고 보존한다", () => {
    const row = { ...item, quantity: 100, days: 0.29, unitPrice: 171 }
    expect(calculatePlan([row], base)).toMatchObject({
      itemAmounts: { a: 4_959 },
      total: 4_959,
    })
  })

  it("1.5일 금액에 관리비를 더한 뒤 기업이윤 10.25%를 적용한다", () => {
    const row = { ...item, quantity: 2, days: 1.5, unitPrice: 40_000 }
    expect(
      calculatePlan([row], {
        ...base,
        managementRate: 0.05,
        profitRate: 0.1025,
      })
    ).toMatchObject({
      subtotal: 120_000,
      managementFee: 6_000,
      profit: 12_915,
      total: 138_915,
    })
  })

  it("서로 다른 구분의 0.5원 두 행은 각각 1원으로 표시하고 합계도 1원이다", () => {
    const half = { ...item, days: 0.5, unitPrice: 1 }
    const rows = [half, { ...half, id: "b", category: "운영" }]
    expect(calculatePlan(rows, base)).toMatchObject({
      itemAmounts: { a: 1, b: 1 },
      categorySubtotals: [
        { category: "제작", amount: 1 },
        { category: "운영", amount: 1 },
      ],
      subtotal: 1,
      total: 1,
    })
  })

  it("관리비 0.5원과 이윤 0.495원을 반올림하기 전의 5.995원에서 내린다", () => {
    expect(
      calculatePlan([{ ...item, unitPrice: 5 }], {
        managementRate: 0.1,
        profitRate: 0.09,
        roundingUnit: null,
      })
    ).toMatchObject({ managementFee: 1, profit: 0, total: 5 })
  })

  it("관리비가 0인 PRD 예시의 최종 금액만 십만 원 단위로 절사한다", () => {
    expect(
      calculatePlan([{ ...item, unitPrice: 1_234_567 }], {
        ...base,
        profitRate: 0.1,
        roundingUnit: 100_000,
      })
    ).toMatchObject({ managementFee: 0, profit: 123_457, total: 1_300_000 })
  })

  it("수량·일수 누락, 단가 누락, 0원과 합계 제외를 구분한다", () => {
    const result = calculatePlan(
      [
        item,
        { ...item, id: "b", quantity: null },
        { ...item, id: "c", days: null },
        { ...item, id: "d", unitPrice: null },
        { ...item, id: "e", quantity: 0 },
        { ...item, id: "f", unitPrice: 0 },
        { ...item, id: "g", excluded: true },
      ],
      base
    )
    expect(result.error).toBeUndefined()
    expect(result.itemAmounts).toEqual({
      a: 1_000,
      b: null,
      c: null,
      d: 0,
      e: 0,
      f: 0,
      g: 0,
    })
    expect(result.total).toBe(1_000)
  })

  it("잘못된 품목의 구분만 오류로 표시하고 다른 품목은 계산한다", () => {
    const result = calculatePlan(
      [item, { ...item, id: "b", category: " 운영 ", days: 1.005 }],
      base
    )
    expect(result.error).toBeTruthy()
    expect(result.invalidCategories).toEqual(new Set(["운영"]))
    expect(result.itemAmounts).toEqual({ a: 1_000, b: null })
  })

  it("안전한 정수 범위를 넘는 품목과 잘못된 계산 조건은 오류를 반환한다", () => {
    const large = { ...item, quantity: 2, unitPrice: Number.MAX_SAFE_INTEGER }
    expect(calculatePlan([large], base).error).toBeTruthy()
    expect(
      calculatePlan([item], { ...base, roundingUnit: 0 }).error
    ).toBeTruthy()
    expect(
      calculatePlan([item], { ...base, profitRate: null }).error
    ).toBeTruthy()
  })
})

describe("숫자 입력 검사", () => {
  it("큰 수량에서도 소수 둘째 자리와 셋째 자리를 구분한다", () => {
    expect(numericError("quantity", 10_000_000_000_000.02)).toBeUndefined()
    expect(numericError("quantity", 10_000_000_000_000.002)).toBeTruthy()
    expect(numericError("days", 10_000_000_000_000.002)).toBeTruthy()
  })

  it("유효일수 0과 백분율 소수 둘째 자리를 허용한다", () => {
    expect(numericError("validDays", 0)).toBeUndefined()
    expect(numericError("managementRate", 0.9999)).toBeUndefined()
    expect(numericError("profitRate", 0.1025)).toBeUndefined()
  })

  it.each([
    ["quantity", -1],
    ["days", 0.001],
    ["unitPrice", 1.5],
    ["unitPrice", NaN],
    ["quantity", Infinity],
    ["validDays", 0.5],
    ["validDays", null],
    ["roundingUnit", 0],
    ["managementRate", 1],
    ["profitRate", 0.10251],
  ] as const)("%s의 잘못된 값 %s에 오류를 반환한다", (name, value) => {
    expect(numericError(name, value)).toBeTruthy()
  })
})
