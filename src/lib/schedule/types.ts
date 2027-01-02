import type { TeamLeave } from "@/lib/leave/rpc"
import type { EventKind } from "@/lib/validations/schedule"

export type ScheduleMember = { id: string; name: string }

export type ScheduleEvent = {
  id: string
  kind: EventKind
  title: string
  startsOn: string
  endsOn: string
  /** "10:00". 시각이 없는 일정은 null */
  startsAt: string | null
  endsAt: string | null
  place: string
  memo: string
  revision: number
  createdBy: string
  canEdit: boolean
  /** 내가 만들었거나 참석하는 일정 */
  mine: boolean
  attendees: ScheduleMember[]
}

export type Holiday = { day: string; name: string; company: boolean }

export type Schedule = {
  events: ScheduleEvent[]
  holidays: Holiday[]
  members: ScheduleMember[]
  /** 휴가. 개인 공간은 항상 빈 배열입니다. */
  leaves: TeamLeave[]
}

/** 웹에서 한 번 읽은 내용 */
export type ScheduleData = Schedule & {
  /** 회사·개인 공간의 이름 */
  space: string
  /** 읽은 시각 "14:05:09" */
  checkedAt: string
}

export type SaveEventResult =
  | { ok: true }
  | {
      ok: false
      reason: "invalid" | "conflict" | "not_found" | "forbidden" | "failed"
    }
