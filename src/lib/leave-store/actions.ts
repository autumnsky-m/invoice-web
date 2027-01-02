"use server"

// 관리자 화면의 연차 저장. 권한과 조건은 DB 함수가 다시 검사합니다.
import { revalidatePath } from "next/cache"
import { z } from "zod"

import { requireOwner } from "@/lib/auth/session"
import { saveResponse, type LeaveSaveResult } from "@/lib/leave/rpc"
import { createSupabaseClient } from "@/lib/supabase/server"
import {
  hireDateSchema,
  holidaySchema,
  leaveSettingsSchema,
} from "@/lib/validations/leave"

const invalid = { ok: false, reason: "invalid" } as const
const failed = { ok: false, reason: "failed" } as const
const id = z.guid()
const days = z.number().min(-366).max(366)

async function write(
  call: (
    client: Awaited<ReturnType<typeof createSupabaseClient>>
  ) => PromiseLike<{ data: unknown; error: unknown }>
): Promise<LeaveSaveResult> {
  await requireOwner()
  const client = await createSupabaseClient()
  try {
    const { data, error } = await call(client)
    if (error) throw new Error("연차 저장 실패")
    return saveResponse.parse(data)
  } catch {
    console.error("연차 설정을 저장하지 못했습니다.")
    return failed
  } finally {
    revalidatePath("/admin/leave")
  }
}

export async function saveLeaveSettings(input: unknown) {
  const value = leaveSettingsSchema.safeParse(input)
  if (!value.success) return invalid
  return write((client) =>
    client.rpc("set_leave_settings", { p_body: value.data })
  )
}

// hireDate가 null이면 지웁니다.
export async function saveHireDate(member: string, hireDate: string | null) {
  const value =
    hireDate === null ? null : hireDateSchema.safeParse({ hireDate })
  if (!id.safeParse(member).success || (value && !value.success)) return invalid
  return write((client) =>
    client.rpc("set_hire_date", {
      p_member: member,
      p_date: value?.data.hireDate,
    })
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
  return write((client) =>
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
  return write((client) =>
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
  return write((client) =>
    client.rpc("delete_leave_adjustment", { p_id: adjustment })
  )
}

export async function saveCompanyHoliday(input: unknown) {
  const value = holidaySchema.safeParse(input)
  if (!value.success) return invalid
  return write((client) =>
    client.rpc("save_company_holiday", {
      p_day: value.data.day,
      p_name: value.data.name,
    })
  )
}

export async function deleteCompanyHoliday(holiday: number) {
  if (!z.int().positive().safeParse(holiday).success) return invalid
  return write((client) =>
    client.rpc("delete_company_holiday", { p_id: holiday })
  )
}
