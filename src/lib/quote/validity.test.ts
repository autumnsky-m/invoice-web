import { describe, expect, it } from "vitest"

import { quoteValidity } from "./validity"

describe("한국 날짜 기준 견적 유효기간", () => {
  it.each([
    ["2026-12-22", 7, "2026-12-29"],
    ["2026-12-25", 7, "2027-01-01"],
    ["2028-02-28", 1, "2028-02-29"],
    ["2027-02-28", 1, "2027-03-01"],
    ["2026-03-08", 0, "2026-03-08"],
    ["2026-10-31", 2, "2026-11-02"],
  ] as const)("%s부터 %i일은 %s까지다", (issueDate, days, end) => {
    const last = new Date(end + "T23:59:59.999+09:00")
    const next = new Date(last.getTime() + 1)
    expect(quoteValidity(issueDate, days, last)).toEqual({
      expiresOn: end,
      isExpired: false,
    })
    expect(quoteValidity(issueDate, days, next)).toEqual({
      expiresOn: end,
      isExpired: true,
    })
  })

  it("작성일 이전에도 내용은 정상으로 표시한다", () => {
    expect(
      quoteValidity("2027-04-01", 0, new Date("2027-03-30T02:00:00Z"))
    ).toEqual({
      expiresOn: "2027-04-01",
      isExpired: false,
    })
  })
})
