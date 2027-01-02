import type { Metadata } from "next"

import { ScheduleScreen } from "@/components/sections/schedule/schedule-screen"
import { ScheduleUnavailable } from "@/components/sections/schedule/schedule-unavailable"
import { requireMember } from "@/lib/auth/session"
import { koreaDate } from "@/lib/format"
import { toMonth } from "@/lib/schedule/month"
import { readSchedule } from "@/lib/schedule-store/read"

export const metadata: Metadata = { title: "일정" }

export default async function SchedulePage({
  searchParams,
}: PageProps<"/schedule">) {
  const { company } = await requireMember()
  const today = koreaDate(new Date())
  const month = toMonth((await searchParams).month, today)
  return (
    <ScheduleScreen
      month={month}
      today={today}
      data={await readSchedule(month, company.name)}
      notice="일정을 새로 불러오지 못했습니다. 아래는 마지막으로 확인한 내용입니다."
      fallback={<ScheduleUnavailable />}
    />
  )
}
