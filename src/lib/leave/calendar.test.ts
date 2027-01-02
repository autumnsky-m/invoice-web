import { describe, expect, it } from "vitest"

import {
  filterHistory,
  hasStatusOption,
  historyYears,
  leaveListDay,
  leaveNames,
  leavesOn,
  monthRange,
} from "./calendar"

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

describe("지난 신청 내역", () => {
  const today = "2027-03-02"
  const item = (startsOn: string, status: string) => ({
    startsOn,
    endsOn: startsOn,
    status,
  })
  const list = [
    item("2028-01-03", "pending"),
    item("2027-02-01", "cancelled"),
    item("2026-12-30", "confirmed"),
    item("2025-05-02", "cancelled"),
  ]
  const pick = (year: string, status = "all") =>
    filterHistory(list, { year, status }, today).map((found) => found.startsOn)

  it("기록이 있는 해를 최근 순으로 고를 수 있습니다", () => {
    expect(historyYears(list)).toEqual(["2028", "2027", "2026", "2025"])
    expect(historyYears([])).toEqual([])
  })

  it("승인이 없는 회사는 기록이 없으면 승인 대기·반려를 두지 않습니다", () => {
    const options = (approvalRequired: boolean, statuses: string[] = []) =>
      ["pending", "confirmed", "rejected", "cancelled"].filter((status) =>
        hasStatusOption(
          status,
          statuses.map((value) => ({ status: value })),
          approvalRequired
        )
      )
    expect(options(true)).toHaveLength(4)
    expect(options(false)).toEqual(["confirmed", "cancelled"])
    expect(options(false, ["rejected"])).toEqual([
      "confirmed",
      "rejected",
      "cancelled",
    ])
  })

  it("기본은 올해와 앞으로의 신청입니다", () => {
    expect(pick("current")).toEqual(["2028-01-03", "2027-02-01"])
    expect(pick("2026")).toEqual(["2026-12-30"])
    expect(pick("all")).toHaveLength(4)
  })

  it("해를 넘는 휴가, 지금 연차 기간, 승인 대기는 기본에서 보입니다", () => {
    const crossing = {
      ...item("2026-12-30", "confirmed"),
      endsOn: "2027-01-04",
    }
    const rows = [
      crossing,
      item("2026-07-01", "confirmed"),
      item("2026-03-01", "pending"),
      item("2026-02-01", "confirmed"),
    ]
    const current = { year: "current", status: "all" }
    const starts = (periodStart?: string) =>
      filterHistory(rows, current, today, periodStart).map((x) => x.startsOn)
    expect(starts()).toEqual(["2026-12-30", "2026-03-01"])
    expect(starts("2026-06-01")).toEqual([
      "2026-12-30",
      "2026-07-01",
      "2026-03-01",
    ])
    expect(starts("2027-01-01")).toEqual(["2026-12-30", "2026-03-01"])
  })

  it("상태를 함께 거릅니다", () => {
    expect(pick("all", "cancelled")).toEqual(["2027-02-01", "2025-05-02"])
    expect(pick("current", "confirmed")).toEqual([])
  })
})
