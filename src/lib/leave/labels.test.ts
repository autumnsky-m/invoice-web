import { describe, expect, it } from "vitest"

import { adjustmentSchema, leaveTotalSchema } from "@/lib/validations/leave"

import { formatDays } from "./labels"

describe("formatDays", () => {
  it("일과 시간으로 나눠 보여 준다", () => {
    expect(formatDays(0, 8)).toBe("0일")
    expect(formatDays(15, 8)).toBe("15일")
    expect(formatDays(5.375, 8)).toBe("5일 3시간")
    expect(formatDays(0.125, 8)).toBe("1시간")
    expect(formatDays(-1.5, 8)).toBe("-1일 4시간")
  })

  it("하루 근무시간이 나눠떨어지지 않아도 시간을 맞춘다", () => {
    expect(formatDays(0.143, 7)).toBe("1시간")
    expect(formatDays(0.25, 7)).toBe("1.75시간")
  })
})

describe("연차 일수 입력", () => {
  it("총 일수는 0 이상의 숫자", () => {
    expect(leaveTotalSchema.parse({ days: " 15.5 " })).toEqual({ days: 15.5 })
    expect(leaveTotalSchema.safeParse({ days: "-1" }).success).toBe(false)
    expect(leaveTotalSchema.safeParse({ days: "" }).success).toBe(false)
    expect(leaveTotalSchema.safeParse({ days: "367" }).success).toBe(false)
  })

  it("추가·차감은 0이 아닌 숫자", () => {
    expect(adjustmentSchema.parse({ days: "-0.125", memo: "" }).days).toBe(
      -0.125
    )
    expect(adjustmentSchema.safeParse({ days: "0", memo: "" }).success).toBe(
      false
    )
    expect(
      adjustmentSchema.safeParse({ days: "0.1234", memo: "" }).success
    ).toBe(false)
  })
})
