"use client"

import { useSearchParams } from "next/navigation"
import { useState } from "react"

import { monthDays } from "@/lib/schedule/month"
import type { ScheduleData } from "@/lib/schedule/types"

import { ScheduleView } from "./schedule-view"

/**
 * 다시 읽기에 실패해도 마지막으로 읽은 내용을 남깁니다.
 * 화면이 통째로 바뀌면 열어 둔 입력 창의 내용이 사라지기 때문입니다.
 * 내용은 이 화면의 메모리에만 두고 저장하지 않습니다.
 */
export function ScheduleScreen({
  month,
  today,
  data,
  notice,
  fallback,
}: {
  month: string
  today: string
  /** 이번에 읽은 내용. 읽지 못했으면 null */
  data: ScheduleData | null
  /** 읽지 못했을 때 달력 위에 띄우는 안내 */
  notice: React.ReactNode
  /** 이 달의 내용을 한 번도 읽지 못했을 때의 화면 */
  fallback: React.ReactNode
}) {
  const day = useSearchParams().get("day")
  const initialDay =
    day?.startsWith(month + "-") && monthDays(month).includes(day)
      ? day
      : undefined
  const [kept, setKept] = useState(data && { month, data })
  if (data && data !== kept?.data) setKept({ month, data })
  const shown = data ?? (kept?.month === month ? kept.data : null)
  if (!shown) return fallback
  return (
    <ScheduleView
      key={initialDay}
      initialDay={initialDay}
      month={month}
      today={today}
      notice={data ? null : notice}
      {...shown}
    />
  )
}
