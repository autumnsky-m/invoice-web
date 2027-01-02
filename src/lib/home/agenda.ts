import { addDays, format, parseISO } from "date-fns"

import type { ScheduleEvent } from "@/lib/schedule/types"

export function afterDays(today: string, days: number) {
  return format(addDays(parseISO(today), days), "yyyy-MM-dd")
}

// 오늘 진행 중인 행사는 오늘 일정에서만 보인다. list_schedule의 정렬을 유지한다.
export function upcomingEvents(events: ScheduleEvent[], today: string) {
  const through = afterDays(today, 30)
  return events.filter(
    (event) =>
      event.kind === "event" &&
      event.startsOn > today &&
      event.startsOn <= through
  )
}
