"use server"

// 연차 저장. 권한과 조건은 DB 함수가 다시 검사합니다.
import { revalidatePath } from "next/cache"
import { z } from "zod"

import { getViewer, requireOwner } from "@/lib/auth/session"
import {
  requestBody,
  saveResponse,
  type LeaveSaveResult,
} from "@/lib/leave/rpc"
import { createSupabaseClient } from "@/lib/supabase/server"
import {
  hireDateSchema,
  holidaySchema,
  leaveRequestSchema,
  leaveSettingsSchema,
} from "@/lib/validations/leave"

const invalid = { ok: false, reason: "invalid" } as const
const failed = { ok: false, reason: "failed" } as const
const id = z.guid()
const days = z.number().min(-366).max(366)

// 회사 설정과 휴일은 대표(owner), 직원의 일수·승인은 대표·관리자(manager), 신청은 누구나(member).
// 업무 화면에서 부르는 저장은 로그인 화면으로 보내면 입력이 사라지므로 실패로 알립니다.
async function write(
  who: "owner" | "manager" | "member",
  call: (
    client: Awaited<ReturnType<typeof createSupabaseClient>>
  ) => PromiseLike<{ data: unknown; error: unknown }>
): Promise<LeaveSaveResult> {
  if (who === "owner") await requireOwner()
  else {
    const viewer = await getViewer()
    if (viewer.status !== "approved") return failed
    if (who === "manager" && viewer.role === "member")
      return { ok: false, reason: "forbidden" }
  }
  const client = await createSupabaseClient()
  try {
    const { data, error } = await call(client)
    if (error) throw new Error("연차 저장 실패")
    return saveResponse.parse(data)
  } catch {
    console.error("연차를 저장하지 못했습니다.")
    return failed
  } finally {
    revalidatePath("/admin/leave")
    revalidatePath("/leave")
    revalidatePath("/schedule")
  }
}

export async function saveLeaveSettings(input: unknown) {
  const value = leaveSettingsSchema.safeParse(input)
  if (!value.success) return invalid
  return write("owner", (client) =>
    client.rpc("set_leave_settings", { p_body: value.data })
  )
}

// hireDate가 null이면 지웁니다.
export async function saveHireDate(member: string, hireDate: string | null) {
  const value =
    hireDate === null ? null : hireDateSchema.safeParse({ hireDate })
  if (!id.safeParse(member).success || (value && !value.success)) return invalid
  return write("manager", (client) =>
    client.rpc("set_hire_date", {
      p_member: member,
      p_date: value?.data.hireDate,
    })
  )
}

/** 비어 있는 본인의 입사일을 넣습니다. */
export async function saveMyHireDate(member: string, hireDate: string) {
  const value = hireDateSchema.safeParse({ hireDate })
  if (!id.safeParse(member).success || !value.success) return invalid
  return write("member", (client) =>
    client.rpc("set_hire_date", {
      p_member: member,
      p_date: value.data.hireDate,
    })
  )
}

// 신청 ID는 화면에서 만들어, 다시 보내도 한 번만 저장합니다.
export async function requestLeave(request: string, input: unknown) {
  const value = leaveRequestSchema.safeParse(input)
  if (!id.safeParse(request).success || !value.success) return invalid
  return write("member", (client) =>
    client.rpc("request_leave", {
      p_id: request,
      p_body: requestBody(value.data),
    })
  )
}

export async function cancelLeave(request: string) {
  if (!id.safeParse(request).success) return invalid
  return write("member", (client) =>
    client.rpc("cancel_leave", { p_id: request })
  )
}

/** 본인의 취소한 신청만 지웁니다. */
export async function deleteLeave(request: string) {
  if (!id.safeParse(request).success) return invalid
  return write("member", (client) =>
    client.rpc("delete_leave", { p_id: request })
  )
}

export async function decideLeave(request: string, approve: boolean) {
  if (!id.safeParse(request).success || typeof approve !== "boolean")
    return invalid
  return write("manager", (client) =>
    client.rpc("decide_leave", { p_id: request, p_approve: approve })
  )
}

export async function saveLeaveTotal(
  member: string,
  year: number,
  total: number
) {
  if (
    !id.safeParse(member).success ||
    !z.int().safeParse(year).success ||
    !days.min(0).safeParse(total).success
  )
    return invalid
  return write("manager", (client) =>
    client.rpc("set_leave_total", {
      p_member: member,
      p_year: year,
      p_days: total,
    })
  )
}

// 추가·차감 ID는 화면에서 만들어, 다시 보내도 한 번만 더해집니다.
export async function addLeaveAdjustment(
  adjustment: string,
  member: string,
  appliesOn: string,
  amount: number,
  memo: string
) {
  if (
    !id.safeParse(adjustment).success ||
    !id.safeParse(member).success ||
    !z.iso.date().safeParse(appliesOn).success ||
    !days.safeParse(amount).success ||
    !z.string().max(200).safeParse(memo).success
  )
    return invalid
  return write("manager", (client) =>
    client.rpc("add_leave_adjustment", {
      p_id: adjustment,
      p_member: member,
      p_applies_on: appliesOn,
      p_days: amount,
      p_memo: memo,
    })
  )
}

export async function deleteLeaveAdjustment(adjustment: string) {
  if (!id.safeParse(adjustment).success) return invalid
  return write("manager", (client) =>
    client.rpc("delete_leave_adjustment", { p_id: adjustment })
  )
}

export async function saveCompanyHoliday(input: unknown) {
  const value = holidaySchema.safeParse(input)
  if (!value.success) return invalid
  return write("owner", (client) =>
    client.rpc("save_company_holiday", {
      p_day: value.data.day,
      p_name: value.data.name,
    })
  )
}

export async function deleteCompanyHoliday(holiday: number) {
  if (!z.int().positive().safeParse(holiday).success) return invalid
  return write("owner", (client) =>
    client.rpc("delete_company_holiday", { p_id: holiday })
  )
}
