import { ChevronLeft, ChevronRight } from "lucide-react"
import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { formatDate } from "@/lib/format"
import { leavePeriodLabel, leaveTimeLabel } from "@/lib/leave/labels"
import type { TeamLeave } from "@/lib/leave/rpc"
import { shiftMonth } from "@/lib/schedule/month"
import { cn } from "@/lib/utils"

import { CancelLeaveButton } from "./cancel-leave-button"
import { LeaveStatus } from "./leave-status"

export function TeamTab({
  month,
  leaves,
  canCancel,
}: {
  month: string
  leaves: TeamLeave[]
  /** 웹의 대표·관리자는 확정된 휴가(지난 휴가 포함)를 취소할 수 있습니다. */
  canCancel: boolean
}) {
  const monthLink = (step: number, label: string, Icon: typeof ChevronLeft) => (
    <Link
      href={{
        pathname: "/leave",
        query: { tab: "team", month: shiftMonth(month, step) },
      }}
      aria-label={label}
      className={cn(buttonVariants({ variant: "outline", size: "icon" }))}
    >
      <Icon aria-hidden />
    </Link>
  )
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-xs sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">팀 휴가</h2>
        <div className="flex items-center gap-2">
          {monthLink(-1, "이전 달", ChevronLeft)}
          <span
            className="min-w-24 text-center font-medium tabular-nums"
            aria-live="polite"
          >
            {formatDate(`${month}-01`, "yyyy년 M월")}
          </span>
          {monthLink(1, "다음 달", ChevronRight)}
        </div>
      </div>
      {leaves.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          이 달에는 휴가가 없습니다.
        </p>
      ) : (
        <ul className="mt-2 divide-y">
          {leaves.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 py-3.5"
            >
              <div className="min-w-0 space-y-1 break-keep">
                <p className="flex flex-wrap items-center gap-2 font-medium wrap-anywhere">
                  {item.name}
                  {item.status === "pending" && (
                    <LeaveStatus status={item.status} />
                  )}
                </p>
                <p className="text-[13px] text-muted-foreground tabular-nums">
                  {leavePeriodLabel(item)} · {leaveTimeLabel(item)}
                </p>
                {item.reason && (
                  <p className="text-[13px] wrap-anywhere text-muted-foreground">
                    {item.reason}
                  </p>
                )}
              </div>
              {canCancel && item.status === "confirmed" && (
                <CancelLeaveButton leave={item} name={item.name} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
