"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import Link from "next/link"
import { useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { guardNavigation } from "@/hooks/use-unsaved-guard"
import { formatDate } from "@/lib/format"
import { formatDays } from "@/lib/leave/labels"
import type { LeaveEmployee } from "@/lib/leave/rpc"
import { roleLabels } from "@/lib/members"
import { cn } from "@/lib/utils"
import type { LeaveSettings } from "@/lib/validations/leave"

import { EmployeeDialog } from "./employee-dialog"

const columns = [
  ["부여", "granted"],
  ["사용", "used"],
  ["대기", "pending"],
  ["남음", "remaining"],
] as const

/** 관리자 화면(admin)과 연차 화면의 [직원 연차] 탭(work)에서 함께 씁니다. */
type Base = "admin" | "work"

function YearLink({
  year,
  label,
  base,
}: {
  year: number
  label: string
  base: Base
}) {
  const Icon = label === "이전 해" ? ChevronLeft : ChevronRight
  return (
    <Link
      href={
        base === "admin"
          ? { pathname: "/admin/leave", query: { year } }
          : { pathname: "/leave", query: { tab: "approve", year } }
      }
      aria-label={label}
      onNavigate={guardNavigation}
      className={cn(buttonVariants({ variant: "outline", size: "icon" }))}
    >
      <Icon aria-hidden />
    </Link>
  )
}

export function EmployeesSection({
  members,
  settings,
  year,
  today,
  base = "admin",
}: {
  members: LeaveEmployee[]
  settings: LeaveSettings
  year: number
  today: string
  base?: Base
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const open = members.find((member) => member.id === openId)
  // 승인이 없는 회사는 이 기간에 대기 일수가 남은 직원이 있을 때만 대기 열을 둡니다.
  const waiting =
    settings.approvalRequired ||
    members.some((member) => !!member.balance?.pending)
  const shownColumns = columns.filter(([, key]) => waiting || key !== "pending")
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-xs sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">직원별 연차</h2>
        {settings.calcMode === "manual" && (
          <div className="flex items-center gap-2">
            <YearLink year={year - 1} label="이전 해" base={base} />
            <span className="min-w-16 text-center font-medium tabular-nums">
              {year}년
            </span>
            <YearLink year={year + 1} label="다음 해" base={base} />
          </div>
        )}
      </div>
      <ul className="mt-2 divide-y">
        {members.map((member) => (
          <li
            key={member.id}
            className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2 md:grid-cols-[minmax(0,1.6fr)_minmax(0,2.4fr)_auto]"
          >
            <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-medium wrap-anywhere">{member.name}</span>
              <span className="text-xs text-muted-foreground">
                {roleLabels[member.role]}
              </span>
              {member.hireEnteredBy === "self" && (
                <Badge variant="secondary">본인 입력</Badge>
              )}
              <span className="text-xs text-muted-foreground tabular-nums">
                {member.hireDate
                  ? `입사일 ${formatDate(member.hireDate, "yyyy. MM. dd.")}`
                  : "입사일 없음"}
              </span>
            </p>
            <dl
              className={cn(
                "col-span-2 row-start-2 grid gap-2 text-center md:col-span-1 md:row-start-auto",
                waiting ? "grid-cols-4" : "grid-cols-3"
              )}
            >
              {shownColumns.map(([label, key]) => (
                <div
                  key={key}
                  className="flex flex-wrap items-baseline justify-center gap-x-1.5"
                >
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd
                    className={cn(
                      "text-sm break-keep tabular-nums",
                      key === "remaining" && "font-semibold"
                    )}
                  >
                    {member.balance
                      ? formatDays(member.balance[key], settings.dailyHours)
                      : "—"}
                  </dd>
                </div>
              ))}
            </dl>
            <Button
              variant="outline"
              aria-label={`${member.name} 연차 편집`}
              onClick={() => setOpenId(member.id)}
            >
              편집
            </Button>
          </li>
        ))}
      </ul>
      {open && (
        <EmployeeDialog
          member={open}
          settings={settings}
          year={year}
          today={today}
          onClose={() => setOpenId(null)}
        />
      )}
    </section>
  )
}
