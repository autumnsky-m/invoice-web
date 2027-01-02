import "server-only"

import { afterDays, upcomingEvents } from "@/lib/home/agenda"
import { toScheduleData } from "@/lib/schedule/rpc"
import { homeConnection } from "./connection"

export async function readHome(today: string) {
  try {
    const connection = await homeConnection()
    if (!connection.ok) return connection
    const { client, space } = connection
    // 월말·연말에도 내일부터 30일을 읽는다. 연차나 직원 현황은 조회하지 않는다.
    const [list, members] = await Promise.all([
      client.rpc("list_schedule", {
        p_from: today,
        p_to: afterDays(today, 30),
      }),
      client.rpc("company_members"),
    ])
    if (list.error || members.error) throw new Error("일정 조회 실패")
    const data = toScheduleData(list.data, members.data, [], space)
    const end = afterDays(today, 6)
    const upcoming = new Set(upcomingEvents(data.events, today))
    return {
      ok: true,
      data: {
        ...data,
        events: data.events.filter((e) => e.startsOn <= end || upcoming.has(e)),
      },
    } as const
  } catch {
    return { ok: false, problem: "failed" } as const
  }
}

export type HomeResult = Awaited<ReturnType<typeof readHome>>
