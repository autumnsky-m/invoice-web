import "server-only"

import { monthDays } from "@/lib/schedule/month"
import { toScheduleData } from "@/lib/schedule/rpc"
import { createSupabaseClient } from "@/lib/supabase/server"

/** 월간 달력에 보이는 기간의 일정과 휴가. 읽지 못하면 null입니다. */
export async function readSchedule(
  month: string,
  company: { kind: "company" | "personal"; name: string }
) {
  const days = monthDays(month)
  const client = await createSupabaseClient()
  try {
    const range = { p_from: days[0], p_to: days[days.length - 1] }
    const [list, members, leaves] = await Promise.all([
      client.rpc("list_schedule", range),
      client.rpc("company_members"),
      // 개인 공간에는 연차가 없어 휴가를 묻지 않습니다.
      company.kind === "company" ? client.rpc("list_leaves", range) : null,
    ])
    if (list.error || members.error || leaves?.error)
      throw new Error("일정 조회 실패")
    return toScheduleData(
      list.data,
      members.data,
      leaves?.data ?? [],
      company.name
    )
  } catch {
    console.error("일정을 읽지 못했습니다.")
    return null
  }
}
