import { describe, expect, it } from "vitest"
import { eventsOn } from "@/lib/schedule/month"
import type { ScheduleEvent } from "@/lib/schedule/types"
import { afterDays, upcomingEvents } from "./agenda"
import { notificationSchema, unreadCount } from "./notifications"

const today = "2027-12-31"
function event(
  startsOn: string,
  endsOn = startsOn,
  kind: ScheduleEvent["kind"] = "event"
): ScheduleEvent {
  return {
    id: crypto.randomUUID(),
    kind,
    title: "가상 행사",
    startsOn,
    endsOn,
    startsAt: null,
    endsAt: null,
    place: "",
    memo: "",
    attendees: [],
    revision: 1,
    canEdit: true,
    createdBy: "가상 회원",
    mine: true,
  }
}
describe("홈", () => {
  it("연말에 진행 중인 행사는 오늘에만, 다음 달 시작하는 행사는 30일까지 표시", () => {
    const ongoing = event("2027-12-30", "2028-01-03")
    const next = event("2028-01-01")
    const end = event("2028-01-30")
    const all = [
      ongoing,
      next,
      event("2028-01-02", "2028-01-02", "meeting"),
      end,
      event("2028-01-31"),
    ]
    expect(eventsOn(all, today)).toEqual([ongoing])
    expect(upcomingEvents(all, today)).toEqual([next, end])
    expect(afterDays("2028-02-28", 1)).toBe("2028-02-29")
    expect(upcomingEvents([], today)).toEqual([])
  })
  it("처리할 휴가 건수와 아직 읽지 않은 알림 수는 별개", () => {
    const at = "2027-01-01T00:00:00+00:00"
    const item = { ...event(today), at, unread: true }
    const data = notificationSchema.parse({
      memberId: crypto.randomUUID(),
      checkedAt: at,
      pending: 2,
      items: [item, { ...item, kind: "request", unread: false }],
    })
    expect(unreadCount(data.items)).toBe(1)
    expect(data.pending).toBe(2)
    expect(unreadCount([])).toBe(0)
  })
})
