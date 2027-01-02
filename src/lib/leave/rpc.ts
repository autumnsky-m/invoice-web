import { z } from "zod"

import { LEAVE_UNITS, leaveSettingsSchema } from "@/lib/validations/leave"

// 웹 DB의 연차 함수가 돌려주는 모양입니다.
const balance = z.object({
  startsOn: z.string(),
  endsOn: z.string(),
  granted: z.number(),
  used: z.number(),
  pending: z.number(),
  remaining: z.number(),
})

const employee = z.object({
  id: z.guid(),
  name: z.string(),
  role: z.enum(["owner", "admin", "member"]),
  hireDate: z.string().nullable(),
  hireEnteredBy: z.enum(["admin", "self"]).nullable(),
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
      unit: z.enum(LEAVE_UNITS),
      startsOn: z.string(),
      endsOn: z.string(),
      half: z.enum(["am", "pm"]).nullable(),
      startsAt: z.string().nullable(),
      minutes: z.number(),
      dayMinutes: z.number(),
      reason: z.string(),
      status: z.enum(["pending", "confirmed", "rejected", "cancelled"]),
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

export const leaveAdminSchema = z.object({
  settings: leaveSettingsSchema,
  members: z.array(employee),
  holidays: z.array(
    z.object({ id: z.number(), day: z.string(), name: z.string() })
  ),
  former: z.array(former),
})

export type LeaveAdminData = z.infer<typeof leaveAdminSchema>
export type LeaveEmployee = LeaveAdminData["members"][number]
export type CompanyHoliday = LeaveAdminData["holidays"][number]
export type FormerEmployee = LeaveAdminData["former"][number]

export const saveResponse = z.union([
  z.object({ ok: z.literal(true) }),
  z.object({
    ok: z.literal(false),
    reason: z.enum([
      "invalid",
      "conflict",
      "not_found",
      "forbidden",
      "locked",
      "mode",
    ]),
  }),
])

export type LeaveSaveResult =
  z.infer<typeof saveResponse> | { ok: false; reason: "failed" }
