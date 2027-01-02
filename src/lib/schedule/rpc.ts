// 웹 DB 일정 함수와 주고받는 모양. 웹과 로컬 앱이 같이 씁니다.
import { z } from "zod"

import { teamLeavesSchema } from "@/lib/leave/rpc"
import { EVENT_KINDS, type EventValues } from "@/lib/validations/schedule"

import type { ScheduleData } from "./types"

const member = z.object({ id: z.guid(), name: z.string() })

export const scheduleMembers = z.array(member)

const schedule = z.object({
  events: z.array(
    z.object({
      id: z.guid(),
      kind: z.enum(EVENT_KINDS),
      title: z.string(),
      startsOn: z.iso.date(),
      endsOn: z.iso.date(),
      startsAt: z.string().nullable(),
      endsAt: z.string().nullable(),
      place: z.string(),
      memo: z.string(),
      revision: z.int().positive(),
      createdBy: z.string(),
      canEdit: z.boolean(),
      mine: z.boolean(),
      attendees: z.array(member),
    })
  ),
  holidays: z.array(
    z.object({ day: z.iso.date(), name: z.string(), company: z.boolean() })
  ),
})

/** list_schedule·company_members·list_leaves의 결과를 화면의 모양으로 바꿉니다. */
export function toScheduleData(
  list: unknown,
  members: unknown,
  leaves: unknown,
  space: string,
  now = new Date()
): ScheduleData {
  return {
    ...schedule.parse(list),
    members: scheduleMembers.parse(members),
    leaves: teamLeavesSchema.parse(leaves),
    space,
    checkedAt: now.toLocaleTimeString("en-GB", { timeZone: "Asia/Seoul" }),
  }
}

/** save_event·delete_event의 결과 */
export const saveResponse = z.union([
  z.object({ ok: z.literal(true) }),
  z.object({
    ok: z.literal(false),
    reason: z.enum(["invalid", "conflict", "not_found", "forbidden"]),
  }),
])

/** save_event에 보내는 내용. 입력하지 않은 시각은 null입니다. */
export function eventBody(value: EventValues) {
  return {
    ...value,
    startsAt: value.startsAt || null,
    endsAt: value.endsAt || null,
  }
}
