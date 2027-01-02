import { describe, expect, it } from "vitest"

import { leaveRequestSchema } from "@/lib/validations/leave"

import { leaveTimeLabel } from "./labels"
import { requestBody } from "./rpc"

const form = {
  unit: "day" as const,
  startsOn: "2027-03-02",
  endsOn: "2027-03-04",
  half: "pm" as const,
  startsAt: "09:00",
  hours: "2",
  reason: "  가상 사유  ",
}
const errors = (value: object) =>
  leaveRequestSchema
    .safeParse({ ...form, ...value })
    .error?.issues.map((issue) => issue.path[0]) ?? []

describe("휴가 신청 입력", () => {
  it("단위에 필요한 칸만 검사합니다", () => {
    expect(errors({ startsAt: "", hours: "" })).toEqual([])
    expect(errors({ endsOn: "2027-03-01" })).toEqual(["endsOn"])
    expect(errors({ endsOn: "2028-03-04" })).toEqual(["endsOn"])
    expect(errors({ unit: "quarter", startsAt: "", hours: "" })).toEqual([
      "startsAt",
    ])
    expect(errors({ unit: "hour", hours: "9" })).toEqual(["hours"])
  })

  it("단위에 필요한 칸만 보냅니다", () => {
    const sent = (unit: "day" | "half" | "quarter" | "hour") =>
      JSON.parse(JSON.stringify(requestBody({ ...form, unit })))
    const common = { startsOn: "2027-03-02", reason: "가상 사유" }
    const same = { ...common, endsOn: "2027-03-02" }
    expect(sent("day")).toEqual({
      ...common,
      unit: "day",
      endsOn: "2027-03-04",
    })
    expect(sent("half")).toEqual({ ...same, unit: "half", half: "pm" })
    expect(sent("quarter")).toEqual({
      ...same,
      unit: "quarter",
      startsAt: "09:00",
    })
    expect(sent("hour")).toEqual({
      ...same,
      unit: "hour",
      startsAt: "09:00",
      hours: 2,
    })
  })

  it("시간을 글로 보여 줍니다", () => {
    const leave = { half: null, startsAt: null, minutes: 480 }
    expect(leaveTimeLabel({ ...leave, unit: "day" })).toBe("종일")
    expect(leaveTimeLabel({ ...leave, unit: "half", half: "am" })).toBe(
      "오전 반차"
    )
    expect(
      leaveTimeLabel({
        ...leave,
        unit: "hour",
        startsAt: "09:00",
        minutes: 120,
      })
    ).toBe("09:00부터 2시간")
  })
})
