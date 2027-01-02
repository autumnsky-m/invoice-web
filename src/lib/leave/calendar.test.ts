import { describe, expect, it } from "vitest"

import { leaveListDay, leaveNames, leavesOn, monthRange } from "./calendar"

// 2027-03-05는 금요일, 03-08은 월요일입니다.
const leave = { startsOn: "2027-03-05", endsOn: "2027-03-09" }
const holidays = [{ day: "2027-03-08" }]

describe("휴가 달력", () => {
  it("달의 첫날과 마지막 날을 돌려줍니다", () => {
    expect(monthRange("2028-02")).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    })
  })

  it("기간 안의 근무일에만 표시합니다", () => {
    const shown = ["04", "05", "06", "07", "08", "09", "10"].filter(
      (day) => leavesOn([leave], `2027-03-${day}`, holidays).length
    )
    expect(shown).toEqual(["05", "09"])
  })

  it("같은 사람의 두 신청은 한 명으로 셉니다", () => {
    expect(
      leaveNames([
        { memberId: "a", name: "가상 직원" },
        { memberId: "a", name: "가상 직원" },
        { memberId: "b", name: "가상 직원" },
      ])
    ).toEqual(["가상 직원", "가상 직원"])
  })

  it("목록에서는 그 달의 첫 근무일에 둡니다", () => {
    expect(leaveListDay(leave, "2027-03", holidays)).toBe("2027-03-05")
    expect(
      leaveListDay(
        { startsOn: "2027-02-26", endsOn: "2027-03-02" },
        "2027-03",
        []
      )
    ).toBe("2027-03-01")
    expect(
      leaveListDay(
        { startsOn: "2027-03-06", endsOn: "2027-03-07" },
        "2027-03",
        []
      )
    ).toBeNull()
    expect(leaveListDay(leave, "2027-04", [])).toBeNull()
  })
})
