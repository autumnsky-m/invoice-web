"use client"

import { useState } from "react"

import type { LeaveData } from "@/lib/leave/rpc"

import { LeaveView, type LeaveTab, type ManageTab } from "./leave-view"

const manageFailed: ManageTab = {
  count: 0,
  content: (
    <p className="py-8 text-center text-sm break-keep text-muted-foreground">
      직원 연차를 불러오지 못했습니다. [동기화]를 눌러 다시 확인해 주세요.
    </p>
  ),
}

/**
 * 다시 읽기에 실패해도 마지막으로 읽은 내용을 남깁니다.
 * 화면이 통째로 바뀌면 열어 둔 입력 창의 내용이 사라지기 때문입니다.
 * 내용은 이 화면의 메모리에만 두고 저장하지 않습니다.
 */
export function LeaveScreen({
  month,
  year,
  today,
  data,
  manage,
  notice,
  fallback,
  initialTab,
}: {
  month: string
  /** [직원 연차] 탭에서 보는 연도 */
  year?: number
  today: string
  /** 이번에 읽은 내용. 읽지 못했으면 null */
  data: LeaveData | null
  /** 웹의 대표·관리자에게만 있는 [직원 연차] 탭. 이번에 읽지 못했으면 null */
  manage?: ManageTab | null
  /** 읽지 못했을 때 위에 띄우는 안내 */
  notice: React.ReactNode
  /** 한 번도 읽지 못했을 때의 화면 */
  fallback: React.ReactNode
  initialTab: LeaveTab
}) {
  const [kept, setKept] = useState(data && { month, year, data, manage })
  // [직원 연차] 탭만 읽지 못해도 마지막 내용을 남겨, 열어 둔 편집 창이 닫히지 않게 합니다.
  const last = kept?.year === year ? kept?.manage : undefined
  const latest = manage === null ? (last ?? manageFailed) : manage
  if (data && data !== kept?.data)
    setKept({ month, year, data, manage: latest })
  const stale = manage === null && latest !== manageFailed
  const shown = data
    ? { data, manage: latest }
    : kept?.month === month
      ? kept
      : null
  if (!shown) return fallback
  return (
    <LeaveView
      month={month}
      today={today}
      data={shown.data}
      manage={shown.manage}
      notice={
        !data
          ? notice
          : stale
            ? "직원 연차를 새로 불러오지 못했습니다. [직원 연차] 탭은 마지막으로 확인한 내용입니다."
            : null
      }
      initialTab={initialTab}
    />
  )
}
