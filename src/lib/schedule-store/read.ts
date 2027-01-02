import "server-only"

import { monthDays } from "@/lib/schedule/month"
import { toScheduleData } from "@/lib/schedule/rpc"
import { createSupabaseClient } from "@/lib/supabase/server"

/** 월간 달력에 보이는 기간의 일정. 읽지 못하면 null입니다. */
export async function readSchedule(month: string, space: string) {
  const days = monthDays(month)
  const client = await createSupabaseClient()
  try {
    const [list, members] = await Promise.all([
      client.rpc("list_schedule", {
        p_from: days[0],
        p_to: days[days.length - 1],
      }),
      client.rpc("company_members"),
    ])
    if (list.error || members.error) throw new Error("일정 조회 실패")
    return toScheduleData(list.data, members.data, space)
  } catch {
    console.error("일정을 읽지 못했습니다.")
    return null
  }
}
