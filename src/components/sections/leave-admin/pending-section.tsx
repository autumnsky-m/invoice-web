"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useLeaveSave } from "@/components/sections/leave/use-leave-save"
import {
  formatDays,
  leavePeriodLabel,
  leaveTimeLabel,
} from "@/lib/leave/labels"
import type { PendingLeave } from "@/lib/leave/rpc"
import { decideLeave } from "@/lib/leave-store/actions"

export function PendingSection({
  pending,
  activeIds,
  viewerId,
  isOwner,
}: {
  pending: PendingLeave[]
  /** 이용 중인 회원. 여기 없는 신청자는 이용 중지 상태입니다. */
  activeIds: string[]
  viewerId: string
  isOwner: boolean
}) {
  const [busy, run] = useLeaveSave()
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-xs sm:px-5">
      <h2 className="font-semibold">승인 대기</h2>
      {pending.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">
          승인을 기다리는 휴가가 없습니다.
        </p>
      ) : (
        <ul className="mt-2 divide-y">
          {pending.map((item) => {
            // 관리자 본인의 신청은 대표나 다른 관리자가 처리합니다.
            const own = item.memberId === viewerId && !isOwner
            const label = `${item.name} ${leavePeriodLabel(item)} ${leaveTimeLabel(item)}`
            return (
              <li
                key={item.id}
                className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2"
              >
                <div className="min-w-0 break-keep">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-medium wrap-anywhere">
                      {item.name}
                    </span>
                    {!activeIds.includes(item.memberId) && (
                      <Badge variant="secondary">이용 중지</Badge>
                    )}
                    <span className="text-[13px] text-muted-foreground tabular-nums">
                      {leavePeriodLabel(item)} · {leaveTimeLabel(item)} ·{" "}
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
                  {own && (
                    <p className="text-xs text-muted-foreground">
                      본인의 신청은 대표나 다른 관리자가 처리합니다.
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    disabled={busy || own}
                    aria-label={`${label} 반려`}
                    onClick={() => {
                      if (window.confirm(`${label} 신청을 반려할까요?`))
                        run(() => decideLeave(item.id, false), "반려했습니다.")
                    }}
                  >
                    반려
                  </Button>
                  <Button
                    disabled={busy || own}
                    aria-label={`${label} 승인`}
                    onClick={() =>
                      run(() => decideLeave(item.id, true), "승인했습니다.")
                    }
                  >
                    승인
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
