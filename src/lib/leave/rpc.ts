// 웹 DB 연차 함수와 주고받는 모양. 웹과 로컬 앱이 같이 씁니다.
import { z } from "zod"

import {
  LEAVE_UNITS,
  leaveSettingsSchema,
  type LeaveRequestValues,
} from "@/lib/validations/leave"

const balance = z.object({
  startsOn: z.string(),
  endsOn: z.string(),
  granted: z.number(),
  used: z.number(),
  pending: z.number(),
  remaining: z.number(),
})

const status = z.enum(["pending", "confirmed", "rejected", "cancelled"])
const hireEnteredBy = z.enum(["admin", "self"]).nullable()

const period = {
  unit: z.enum(LEAVE_UNITS),
  startsOn: z.string(),
  endsOn: z.string(),
  half: z.enum(["am", "pm"]).nullable(),
  startsAt: z.string().nullable(),
  minutes: z.number(),
}

/** my_leave: 본인의 설정·입사일·잔여·신청 */
export const myLeaveSchema = z.object({
  memberId: z.guid(),
  settings: leaveSettingsSchema,
  hireDate: z.string().nullable(),
  hireEnteredBy,
  balance: balance.nullable(),
  requests: z.array(
    z.object({
      id: z.guid(),
      ...period,
      dayMinutes: z.number(),
      reason: z.string(),
      status,
      canCancel: z.boolean(),
    })
  ),
})

/** list_leaves: 구성원의 휴가. 남의 사유는 대표·관리자만 받습니다. */
export const teamLeavesSchema = z.array(
  z.object({
    id: z.guid(),
    memberId: z.guid(),
    name: z.string(),
    ...period,
    status,
    mine: z.boolean(),
    reason: z.string().nullable(),
  })
)

const employee = z.object({
  id: z.guid(),
  name: z.string(),
  role: z.enum(["owner", "admin", "member"]),
  hireDate: z.string().nullable(),
  hireEnteredBy,
  balance: balance.nullable(),
  total: z.number().nullable(),
  adjustments: z.array(
    z.object({
      id: z.guid(),
      appliesOn: z.string(),
      days: z.number(),
      memo: z.string(),
    })
  ),
})

// 탈퇴·삭제한 회원의 기록. 3년 동안 남습니다.
const former = z.object({
  id: z.guid(),
  name: z.string(),
  hireDate: z.string().nullable(),
  leftOn: z.string(),
  purgeOn: z.string(),
  requests: z.array(
    z.object({
      ...period,
      dayMinutes: z.number(),
      reason: z.string(),
      status,
    })
  ),
  grants: z.array(
    z.object({
      kind: z.enum(["total", "adjust"]),
      appliesOn: z.string(),
      days: z.number(),
      memo: z.string(),
    })
  ),
  // 입사일 기준이던 회사만 채워집니다.
  accruals: z.array(
    z.object({ startsOn: z.string(), endsOn: z.string(), days: z.number() })
  ),
})

/** leave_admin: 대표·관리자의 설정·직원별 현황·승인 대기 */
export const leaveAdminSchema = z.object({
  settings: leaveSettingsSchema,
  members: z.array(employee),
  pending: z.array(
    z.object({
      id: z.guid(),
      memberId: z.guid(),
      name: z.string(),
      ...period,
      dayMinutes: z.number(),
      reason: z.string(),
    })
  ),
  holidays: z.array(
    z.object({ id: z.number(), day: z.string(), name: z.string() })
  ),
  former: z.array(former),
})

export type LeaveAdminData = z.infer<typeof leaveAdminSchema>
export type LeaveEmployee = LeaveAdminData["members"][number]
export type PendingLeave = LeaveAdminData["pending"][number]
export type CompanyHoliday = LeaveAdminData["holidays"][number]
export type FormerEmployee = LeaveAdminData["former"][number]
export type MyLeave = z.infer<typeof myLeaveSchema>
export type MyLeaveRequest = MyLeave["requests"][number]
export type TeamLeave = z.infer<typeof teamLeavesSchema>[number]

/** 웹에서 한 번 읽은 연차 화면의 내용 */
export type LeaveData = {
  mine: MyLeave
  /** 보고 있는 달의 팀 휴가 */
  team: TeamLeave[]
  /** 회사 이름 */
  space: string
  /** 읽은 시각 "14:05:09" */
  checkedAt: string
}

export function toLeaveData(
  mine: unknown,
  team: unknown,
  space: string,
  now = new Date()
): LeaveData {
  return {
    mine: myLeaveSchema.parse(mine),
    team: teamLeavesSchema.parse(team),
    space,
    checkedAt: now.toLocaleTimeString("en-GB", { timeZone: "Asia/Seoul" }),
  }
}

/** 저장 함수들의 결과 */
export const saveResponse = z.union([
  z.object({
    ok: z.literal(true),
    /** request_leave만 돌려줍니다. */
    status: z.enum(["pending", "confirmed"]).optional(),
  }),
  z.object({
    ok: z.literal(false),
    reason: z.enum([
      "invalid",
      "conflict",
      "not_found",
      "forbidden",
      "locked",
      "mode",
      "unit",
      "no_holidays",
      "no_workday",
      "no_hire_date",
      "before_hire",
      "split_period",
      "overlap",
      "balance",
      "past",
      "self",
    ]),
  }),
])

export type LeaveSaveResult =
  z.infer<typeof saveResponse> | { ok: false; reason: "failed" }

/** request_leave에 보내는 내용. 단위에 필요 없는 칸은 빼고 보냅니다. */
export function requestBody(value: LeaveRequestValues) {
  const { unit, startsOn, reason } = value
  const timed = unit === "quarter" || unit === "hour"
  return {
    unit,
    startsOn,
    endsOn: unit === "day" ? value.endsOn : startsOn,
    half: unit === "half" ? value.half : undefined,
    startsAt: timed ? value.startsAt : undefined,
    hours: unit === "hour" ? Number(value.hours) : undefined,
    reason: reason.trim(),
  }
}
