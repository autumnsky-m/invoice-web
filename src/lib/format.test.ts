import { afterEach, describe, expect, it, vi } from "vitest"

import {
  formatCurrency,
  formatKoreaDateTime,
  formatDate,
  formatNumber,
  formatPercent,
  formatRelative,
  koreaDate,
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

it("한국 자정에 작성일의 연도와 날짜를 바꾼다", () => {
  expect(koreaDate(new Date("2026-12-31T14:59:59.999Z"))).toBe("2026-12-31")
  expect(koreaDate(new Date("2026-12-31T15:00:00.000Z"))).toBe("2027-01-01")
})

it("이관 시각을 한국 시간으로 표시하고 날짜가 넘어가면 자정부터 표시한다", () => {
  expect(formatKoreaDateTime("2026-12-31T15:00:00.000Z")).toBe(
    "2027. 01. 01. 00:00"
  )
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

  it("비율을 0과 소수 자릿수까지 백분율로 표시한다", () => {
    expect(formatPercent(0)).toBe("0%")
    expect(formatPercent(0.1025)).toBe("10.25%")
  })
})
