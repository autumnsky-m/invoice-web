import "server-only"

import { requireOwner } from "@/lib/auth/session"
import { leaveAdminSchema } from "@/lib/leave/rpc"
import { createSupabaseClient } from "@/lib/supabase/server"

/** 관리자 화면의 설정, on이 속한 기간의 직원별 현황, 회사 휴일 */
export async function readLeaveAdmin(on: string) {
  await requireOwner()
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("leave_admin", { p_on: on })
  if (error) throw new Error("연차 정보를 불러올 수 없습니다.")
  return leaveAdminSchema.parse(data)
}
