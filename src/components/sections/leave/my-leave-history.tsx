"use client"

import { useState } from "react"

import { Choice } from "@/components/sections/minutes-editor/list-controls"
import {
  filterHistory,
  hasStatusOption,
  historyYears,
} from "@/lib/leave/calendar"
import {
  formatDays,
  leavePeriodLabel,
  leaveTimeLabel,
  statusLabels,
} from "@/lib/leave/labels"
import type { MyLeave } from "@/lib/leave/rpc"

import { CancelLeaveButton, DeleteLeaveButton } from "./cancel-leave-button"
import { LeaveStatus } from "./leave-status"

/** 내 신청 내역. 기본은 올해와 앞으로의 신청이고 연도·상태로 골라 봅니다. */
export function MyLeaveHistory({
  mine,
  today,
}: {
  mine: MyLeave
  today: string
}) {
  const { requests, balance, settings } = mine
  const [pickedYear, setYear] = useState("current")
  const [pickedStatus, setStatus] = useState("all")
  const statusOptions: Record<string, string> = {
    all: "모든 상태",
    ...Object.fromEntries(
      Object.entries(statusLabels).filter(([value]) =>
        hasStatusOption(value, requests, settings.approvalRequired)
      )
    ),
  }
  const status = pickedStatus in statusOptions ? pickedStatus : "all"
  // 키가 숫자 모양이면 객체의 순서가 바뀌므로 y를 붙입니다.
  const yearOptions: Record<string, string> = {
    current: settings.calcMode === "manual" ? "올해·예정" : "이번 기간·예정",
    ...Object.fromEntries(
      historyYears(requests).map((value) => [`y${value}`, `${value}년`])
    ),
    all: "최근 4년",
  }
  // 고른 해의 신청을 모두 지우면 기본으로 돌아갑니다.
  const year = pickedYear in yearOptions ? pickedYear : "current"
  const shown = filterHistory(
    requests,
    { year: year.replace(/^y/, ""), status },
    today,
    balance?.startsOn
  )
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-xs sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">
          내 신청 내역
          {shown.length > 0 && (
            <span className="ml-1.5 text-xs font-normal text-muted-foreground tabular-nums">
              {shown.length}건
            </span>
          )}
        </h2>
        <div className="flex gap-2">
          <Choice
            label="연도"
            value={year}
            options={yearOptions}
            onChange={setYear}
          />
          <Choice
            label="상태"
            value={status}
            options={statusOptions}
            onChange={setStatus}
          />
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">
          {requests.length === 0
            ? "신청한 휴가가 없습니다."
            : "조건에 맞는 신청이 없습니다."}
        </p>
      ) : (
        <ul className="mt-2 divide-y">
          {shown.map((item) => (
            <li
              key={item.id}
              className="flex min-h-12 items-center justify-between gap-3 py-2"
            >
              <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 break-keep tabular-nums">
                <span className="font-medium">
                  {item.startsOn.slice(0, 4) !== today.slice(0, 4) &&
                    `${item.startsOn.slice(0, 4)}년 `}
                  {leavePeriodLabel(item)}
                </span>
                <LeaveStatus status={item.status} />
                <span className="text-[13px] text-muted-foreground">
                  {leaveTimeLabel(item)} ·{" "}
                  {formatDays(
                    item.minutes / item.dayMinutes,
                    item.dayMinutes / 60
                  )}
                </span>
                {item.reason && (
                  <span className="text-[13px] wrap-anywhere text-muted-foreground">
                    {item.reason}
                  </span>
                )}
              </p>
              {item.canCancel && <CancelLeaveButton leave={item} />}
              {item.status === "cancelled" && (
                <DeleteLeaveButton leave={item} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
