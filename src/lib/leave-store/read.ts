import "server-only"

import { notFound } from "next/navigation"

import { requireMember, requireOwner } from "@/lib/auth/session"
import { monthRange } from "@/lib/leave/calendar"
import { leaveAdminSchema, toLeaveData } from "@/lib/leave/rpc"
import { createSupabaseClient } from "@/lib/supabase/server"

/** 연차 화면의 내 연차와 그 달의 팀 휴가. 읽지 못하면 null입니다. */
export async function readLeave(month: string, space: string) {
  const { from, to } = monthRange(month)
  const client = await createSupabaseClient()
  try {
    const [mine, team] = await Promise.all([
      client.rpc("my_leave"),
      client.rpc("list_leaves", { p_from: from, p_to: to }),
    ])
    if (mine.error || team.error) throw new Error("연차 조회 실패")
    return toLeaveData(mine.data, team.data, space)
  } catch {
    console.error("연차를 읽지 못했습니다.")
    return null
  }
}

/** [직원 연차] 탭의 승인 대기와 직원별 현황. 대표·관리자만 읽고, 읽지 못하면 null입니다. */
export async function readLeaveManage(on: string) {
  if ((await requireMember()).role === "member") notFound()
  const client = await createSupabaseClient()
  try {
    const { data, error } = await client.rpc("leave_admin", { p_on: on })
    if (error) throw new Error("연차 조회 실패")
    return leaveAdminSchema.parse(data)
  } catch {
    console.error("승인 대기를 읽지 못했습니다.")
    return null
  }
}

/** 관리자 화면의 설정, on이 속한 기간의 직원별 현황, 회사 휴일 */
export async function readLeaveAdmin(on: string) {
  await requireOwner()
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("leave_admin", { p_on: on })
  if (error) throw new Error("연차 정보를 불러올 수 없습니다.")
  return leaveAdminSchema.parse(data)
}
