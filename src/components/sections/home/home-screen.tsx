"use client"

import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  CalendarOff,
  FolderClosed,
  NotebookText,
  Plus,
  RefreshCw,
} from "lucide-react"
import type { Route } from "next"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { useNotifications } from "@/components/providers/notification-provider"
import { useScheduleScope } from "@/components/sections/schedule/schedule-toggle"
import { EventDialog } from "@/components/sections/schedule/event-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import { useOnline } from "@/hooks/use-online"
import { useRefreshOnReturn } from "@/hooks/use-refresh-on-return"
import { guardNavigation } from "@/hooks/use-unsaved-guard"
import { formatDate } from "@/lib/format"
import type { HomeResult } from "@/lib/home-store/read"
import type { ScheduleEvent } from "@/lib/schedule/types"
import { cn } from "@/lib/utils"

import { AgendaCards } from "./agenda-cards"

type Target = { id: string; day: string; initial: ScheduleEvent | null }

function Documents() {
  return (
    <nav aria-label="문서 바로가기" className="grid grid-cols-2 gap-3 sm:gap-5">
      {(
        [
          ["/quotes", "프로젝트", FolderClosed],
          ["/minutes", "회의록", NotebookText],
        ] as const
      ).map(([href, label, Icon]) => (
        <Link
          key={href}
          href={href}
          onNavigate={guardNavigation}
          className="group flex min-w-0 items-center gap-2 rounded-2xl border bg-card px-3 py-4 text-sm font-semibold shadow-xs transition-colors hover:border-primary/40 sm:gap-3 sm:px-5 sm:text-base"
        >
          <Icon
            className="size-8 rounded-xl bg-accent p-2 text-primary sm:size-10 sm:p-2.5"
            aria-hidden
          />
          {label}
          <ArrowUpRight
            aria-hidden
            className="ml-auto size-4 text-muted-foreground group-hover:text-primary"
          />
        </Link>
      ))}
    </nav>
  )
}

export function HomeScreen({
  name,
  today,
  result,
  connectionHref,
}: {
  name: string
  today: string
  result: HomeResult
  connectionHref?: Route
}) {
  const router = useRouter()
  const notifications = useNotifications()
  const [syncing, startSync] = useTransition()
  const online = useOnline()
  const [target, setTarget] = useState<Target>()
  const [last, setLast] = useState(result.ok ? result.data : null)
  if (result.ok && last !== result.data) setLast(result.data)
  const unavailable =
    !result.ok &&
    (result.problem === "failed" || result.problem === "unavailable")
  const data = result.ok ? result.data : unavailable ? last : null
  if (!data && last) setLast(null)
  const disconnected = !result.ok && !unavailable
  useRefreshOnReturn(target || disconnected ? null : 15_000)
  function sync() {
    notifications?.refresh()
    startSync(() => router.refresh())
  }
  function create(day: string) {
    setTarget({ id: crypto.randomUUID(), day, initial: null })
  }
  const { shown, scopeToggle } = useScheduleScope(data?.events ?? [])
  const disabled = !online || !result.ok
  return (
    <>
      <OperatorPageHeader
        title="홈"
        className="min-w-0 flex-1 flex-row items-center justify-between gap-2"
        actions={
          <>
            {data && (
              <span className="mr-2 hidden items-center gap-1.5 text-xs text-muted-foreground tabular-nums lg:flex">
                <Building2 aria-hidden className="size-3.5" />
                <span className="max-w-40 truncate font-medium">
                  {data.space}
                </span>{" "}
                · 마지막 확인 {data.checkedAt}
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={syncing || !online}
              onClick={sync}
              className="px-3"
            >
              <RefreshCw
                aria-hidden
                className={cn(syncing && "animate-spin")}
              />
              <span className="sr-only sm:not-sr-only">동기화</span>
            </Button>
            {data && (
              <Button
                type="button"
                size="lg"
                disabled={disabled}
                onClick={() => create(today)}
                className="font-semibold"
              >
                <Plus aria-hidden />새 일정
              </Button>
            )}
          </>
        }
      />
      <div className="@container/home flex min-w-0 flex-1 flex-col rounded-b-2xl bg-background/70 p-4 lg:p-6">
        <div className="mx-auto grid w-full max-w-[1440px] min-w-0 gap-4 sm:gap-5">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 px-0.5 py-1 sm:py-2">
            <div className="grid min-w-0 gap-2 max-sm:w-full">
              <p className="flex items-center gap-1.5 text-[13px] font-semibold text-primary">
                <CalendarDays className="size-4" aria-hidden />
                {formatDate(today, "yyyy년 M월 d일 EEEE")}
              </p>
              <p className="text-[22px] font-bold tracking-tight wrap-anywhere sm:text-[26px]">
                {name ? name + "님, " : ""}안녕하세요
              </p>
            </div>
            {data && (
              <div className="ml-auto max-sm:order-last">{scopeToggle}</div>
            )}
            {data && (
              <div className="flex w-full max-w-full flex-wrap items-center gap-1 text-xs text-muted-foreground max-sm:w-auto max-sm:max-w-[48%] lg:hidden">
                <span className="truncate">{data.space}</span>
                <span className="shrink-0 tabular-nums">
                  · 마지막 확인 {data.checkedAt}
                </span>
              </div>
            )}
          </div>
          {data ? (
            <>
              {disabled && (
                <p
                  role="status"
                  className="rounded-xl bg-warning px-4 py-3 text-warning-foreground"
                >
                  연결을 확인해 주세요. 마지막으로 확인한 일정을 표시합니다.
                </p>
              )}
              <AgendaCards
                key={today}
                today={today}
                data={{ ...data, events: shown }}
                create={create}
                disabled={disabled}
                open={(item) =>
                  setTarget({ id: item.id, day: item.startsOn, initial: item })
                }
              />
            </>
          ) : (
            <>
              <section className="flex flex-col items-center gap-3 rounded-2xl border bg-card px-6 py-12 text-center break-keep shadow-xs sm:py-16">
                <CalendarOff
                  aria-hidden
                  className="mb-2 size-14 rounded-2xl bg-accent p-3.5 text-primary"
                />
                <h2 className="text-lg font-bold">
                  {disconnected && connectionHref
                    ? "웹에 연결해 일정을 확인하세요"
                    : "일정을 불러오지 못했습니다"}
                </h2>
                <p className="max-w-md text-sm leading-6 text-muted-foreground">
                  {disconnected && connectionHref
                    ? "웹 계정에 연결하면 오늘 일정과 다가오는 행사, 알림을 볼 수 있습니다. 문서 작업은 지금도 가능합니다."
                    : "연결 상태를 확인한 뒤 다시 시도해 주세요."}
                </p>
                {connectionHref && disconnected ? (
                  <Link
                    href={connectionHref}
                    onNavigate={guardNavigation}
                    className={cn(buttonVariants({ size: "lg" }), "mt-2")}
                  >
                    웹 연결 열기
                  </Link>
                ) : (
                  <Button onClick={sync} disabled={syncing || !online}>
                    다시 확인
                  </Button>
                )}
              </section>
              <Documents />
            </>
          )}
        </div>
      </div>
      {target && data && (
        <EventDialog
          key={target.id}
          {...target}
          latest={data.events.find((item) => item.id === target.id)}
          members={data.members}
          onClose={() => {
            setTarget(undefined)
            startSync(() => router.refresh())
          }}
        />
      )}
    </>
  )
}
