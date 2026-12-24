"use client"

import {
  ArrowRightLeft,
  ShieldCheck,
  UserRound,
  UserRoundCheck,
} from "lucide-react"
import { useState } from "react"

import { useAdminDirectory } from "@/components/providers/admin-provider"
import { Button } from "@/components/ui/button"
import { formatDate, formatKoreaDateTime } from "@/lib/format"
import { memberEvents } from "@/lib/member-events"
import { eventLabels, roleLabels } from "@/lib/members"
import { cn } from "@/lib/utils"

const groups = ["전체", "회원 상태", "권한 변경", "대표 이관"] as const

export function AdminHistory({ compact = false }: { compact?: boolean }) {
  const { members, removedHistory } = useAdminDirectory()
  const [group, setGroup] = useState<(typeof groups)[number]>("전체")
  const events = memberEvents(members, removedHistory).map((event) => ({
    ...event,
    group: event.transferId
      ? "대표 이관"
      : event.action === "promote" || event.action === "demote"
        ? "권한 변경"
        : "회원 상태",
  }))
  const list = compact
    ? events.slice(0, 5)
    : events.filter((event) => group === "전체" || event.group === group)
  return (
    <>
      {!compact && (
        <>
          <h1 className="mb-5 text-[26px] font-bold tracking-tight">
            처리 이력
          </h1>
          <div
            className="mb-5 flex flex-wrap gap-2"
            role="group"
            aria-label="이력 분류"
          >
            {groups.map((item) => (
              <Button
                type="button"
                variant={group === item ? "default" : "outline"}
                key={item}
                aria-pressed={item === group}
                className="h-10 rounded-[10px] px-3"
                onClick={() => setGroup(item)}
              >
                {item}
              </Button>
            ))}
          </div>
        </>
      )}
      <div
        className={cn(
          !compact && "rounded-2xl border bg-card px-4 shadow-xs sm:px-6"
        )}
      >
        {list.length ? (
          <ol className="divide-y">
            {list.map(
              (
                { action, actor, targets, at, transferId, fromRole, toRole },
                index
              ) => {
                const Icon = transferId
                  ? ArrowRightLeft
                  : fromRole
                    ? ShieldCheck
                    : action === "approve"
                      ? UserRoundCheck
                      : UserRound
                return (
                  <li
                    key={index}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-4"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground">
                      <Icon aria-hidden className="size-[17px]" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1 wrap-anywhere break-keep">
                      <p className="text-sm font-semibold">
                        {eventLabels[action]}
                      </p>
                      <p className="text-[13px] text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {targets.join(" · ")}
                        </span>
                        {!transferId && fromRole && toRole && (
                          <span>
                            {" "}
                            · {roleLabels[fromRole]} → {roleLabels[toRole]}
                          </span>
                        )}
                        <span> · 처리자 {actor}</span>
                      </p>
                    </div>
                    <time
                      dateTime={at}
                      className="basis-full pl-12 text-[13px] text-muted-foreground tabular-nums sm:basis-auto sm:pl-0"
                    >
                      {at.includes("T")
                        ? formatKoreaDateTime(at)
                        : formatDate(at, "yyyy.MM.dd")}
                    </time>
                  </li>
                )
              }
            )}
          </ol>
        ) : (
          <p className="py-12 text-center text-sm text-muted-foreground">
            처리 이력이 없습니다.
          </p>
        )}
      </div>
    </>
  )
}
