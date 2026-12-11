import { afterEach, describe, expect, it, vi } from "vitest"

import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatRelative,
} from "./format"

describe("formatDate", () => {
  it("날짜 문자열을 한국어 기본 형식으로 표시한다", () => {
    expect(formatDate("2026-12-07")).toBe("2026년 12월 7일")
  })

  it("패턴을 지정할 수 있다", () => {
    expect(formatDate("2026-12-07", "yyyy.MM.dd")).toBe("2026.12.07")
  })

  it("Date 객체도 받는다", () => {
    expect(formatDate(new Date(2026, 0, 5))).toBe("2026년 1월 5일")
  })
})

describe("formatRelative", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("현재 시각 기준 상대 시간을 표시한다", () => {
    // 현재 시각을 고정해야 결과가 항상 같습니다.
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 10))

    expect(formatRelative("2026-12-07")).toBe("3일 전")
  })
})

describe("숫자 포맷", () => {
  it("원화 통화 기호와 천 단위 구분을 붙인다", () => {
    expect(formatCurrency(1_234_000)).toBe("₩1,234,000")
  })

  it("천 단위 구분 숫자를 만든다", () => {
    expect(formatNumber(12_345)).toBe("12,345")
  })
})
