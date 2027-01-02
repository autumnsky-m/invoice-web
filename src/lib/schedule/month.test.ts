import { describe, expect, it } from "vitest"

import { eventSchema } from "@/lib/validations/schedule"

import {
  eventsInMonth,
  eventsOn,
  listDay,
  monthDays,
  shiftMonth,
  toMonth,
} from "./month"

describe("월간 달력", () => {
  it("일요일부터 그 달이 걸친 주를 채운다", () => {
    const days = monthDays("2027-03")
    expect(days[0]).toBe("2027-02-28")
    expect(days.at(-1)).toBe("2027-04-03")
    expect(days).toHaveLength(35)
    expect(monthDays("2026-02")).toHaveLength(28)
  })

  it("달을 앞뒤로 옮기고 잘못된 값은 오늘의 달로 바꾼다", () => {
    expect(shiftMonth("2027-01", -1)).toBe("2026-12")
    expect(shiftMonth("2027-12", 1)).toBe("2028-01")
    expect(toMonth("2027-13", "2027-01-02")).toBe("2027-01")
    expect(toMonth(["2027-03"], "2027-01-02")).toBe("2027-01")
    expect(toMonth("2027-03", "2027-01-02")).toBe("2027-03")
  })

  it("여러 날 일정은 걸친 날마다 보이고 목록에는 한 번만 둔다", () => {
    const trip = { startsOn: "2027-03-30", endsOn: "2027-04-02" }
    expect(eventsOn([trip], "2027-04-01")).toEqual([trip])
    expect(eventsOn([trip], "2027-04-03")).toEqual([])
    expect(listDay(trip, "2027-03")).toBe("2027-03-30")
    expect(listDay(trip, "2027-04")).toBe("2027-04-01")
  })

  it("목록과 요약에는 그 달에 걸친 일정만 둔다", () => {
    const events = [
      // 달력에는 보이지만 지난달에 끝난 일정
      { startsOn: "2026-12-30", endsOn: "2026-12-30" },
      { startsOn: "2026-12-31", endsOn: "2027-01-02" },
      { startsOn: "2027-01-31", endsOn: "2027-02-01" },
      { startsOn: "2027-02-01", endsOn: "2027-02-01" },
    ]
    expect(eventsInMonth(events, "2027-01")).toEqual(events.slice(1, 3))
  })
})

describe("일정 입력 검사", () => {
  const value = {
    kind: "meeting",
    title: "검토 회의",
    startsOn: "2027-03-02",
    endsOn: "2027-03-02",
    startsAt: "10:00",
    endsAt: "11:00",
    place: "",
    memo: "",
    attendeeIds: [],
  }
  const failed = (change: Partial<typeof value>) =>
    eventSchema
      .safeParse({ ...value, ...change })
      .error?.issues.map((issue) => issue.path.join("."))

  it("올바른 입력과 시각 없는 일정을 받는다", () => {
    expect(failed({})).toBeUndefined()
    expect(failed({ startsAt: "", endsAt: "" })).toBeUndefined()
    // 다음 날까지 이어지면 끝 시각이 더 일러도 됩니다.
    expect(failed({ endsOn: "2027-03-03", endsAt: "09:00" })).toBeUndefined()
  })

  it("DB가 거절하는 입력을 같은 칸에서 알린다", () => {
    expect(failed({ title: "  " })).toEqual(["title"])
    expect(failed({ endsOn: "2027-03-01" })).toEqual(["endsOn"])
    expect(failed({ endsOn: "2028-03-02" })).toEqual(["endsOn"])
    expect(failed({ startsAt: "" })).toEqual(["startsAt"])
    expect(failed({ endsAt: "09:00" })).toEqual(["endsAt"])
    expect(failed({ startsAt: "24:00", endsAt: "" })).toEqual(["startsAt"])
  })
})
