"use client"

import {
  Building2,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  List,
  Plus,
  RefreshCw,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import useLocalStorageState from "use-local-storage-state"

import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { Button, buttonVariants } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useOnline } from "@/hooks/use-online"
import { useRefreshOnReturn } from "@/hooks/use-refresh-on-return"
import { formatDate } from "@/lib/format"
import { leaveListDay, leavesOn } from "@/lib/leave/calendar"
import type { TeamLeave } from "@/lib/leave/rpc"
import {
  dayLabel,
  kindDots,
  kindLabels,
  periodLabel,
} from "@/lib/schedule/labels"
import {
  eventsInMonth,
  eventsOn,
  listDay,
  shiftMonth,
} from "@/lib/schedule/month"
import type { Holiday, ScheduleData, ScheduleEvent } from "@/lib/schedule/types"
import { cn } from "@/lib/utils"
import { EVENT_KINDS } from "@/lib/validations/schedule"

import { EventDialog } from "./event-dialog"
import { EventItem } from "./event-item"
import { LeaveRows } from "./leave-rows"
import { MonthGrid } from "./month-grid"

type Target = { id: string; day: string; initial: ScheduleEvent | null }

function Toggle<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: [T, string][]
  onChange: (value: T) => void
}) {
  return (
    <ToggleGroup
      aria-label={label}
      spacing={1}
      className="flex-1 rounded-xl border bg-muted/80 p-0.5 @2xl:flex-none"
      value={[value]}
      onValueChange={([next]) => next && onChange(next as T)}
    >
      {options.map(([key, name]) => (
        <ToggleGroupItem
          key={key}
          value={key}
          className="h-8 flex-1 cursor-pointer gap-1.5 px-2 text-[13px] text-muted-foreground hover:text-foreground aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-primary aria-pressed:shadow-sm @sm:px-3 @sm:text-sm"
        >
          {key === "month" && <CalendarDays aria-hidden />}
          {key === "list" && <List aria-hidden />}
          {name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

function HolidayNames({ holidays }: { holidays: Holiday[] }) {
  return holidays.map((holiday) => (
    <span
      key={`${holiday.company}-${holiday.name}`}
      className="text-[13px] font-medium wrap-anywhere text-destructive"
    >
      {holiday.name}
      {holiday.company && " (회사 휴일)"}
    </span>
  ))
}

function EventListSummary({ events }: { events: ScheduleEvent[] }) {
  const counts = EVENT_KINDS.map((kind) => ({
    kind,
    count: events.filter((event) => event.kind === kind).length,
  }))
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-xs @5xl:p-5">
      <h3 className="flex items-center justify-between font-semibold">
        일정 목록 요약
        <span className="text-primary tabular-nums">{events.length}건</span>
      </h3>
      <div
        aria-hidden
        className="my-4 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-muted"
      >
        {counts.map(
          ({ kind, count }) =>
            count > 0 && (
              <span
                key={kind}
                className={kindDots[kind]}
                style={{ flex: count }}
              />
            )
        )}
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[13px]">
        {counts.map(({ kind, count }) => (
          <div key={kind} className="flex items-center justify-between gap-2">
            <dt className="flex items-center gap-2 text-muted-foreground">
              <span
                aria-hidden
                className={cn("size-2 rounded-full", kindDots[kind])}
              />
              {kindLabels[kind]}
            </dt>
            <dd className="font-medium tabular-nums">{count}건</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function EventList({
  month,
  events: inMonth,
  leaves,
  holidays,
  onOpen,
}: {
  month: string
  events: ScheduleEvent[]
  leaves: TeamLeave[]
  holidays: Holiday[]
  onOpen: (event: ScheduleEvent) => void
}) {
  const marked = holidays.filter(({ day }) => day.startsWith(month))
  const away = leaves.map((leave) => ({
    day: leaveListDay(leave, month, holidays),
    leave,
  }))
  const days = [
    ...new Set([
      ...inMonth.map((event) => listDay(event, month)),
      ...marked.map(({ day }) => day),
      ...away.flatMap(({ day }) => day ?? []),
    ]),
  ].sort()

  if (!days.length)
    return (
      <p className="flex flex-col items-center gap-4 rounded-2xl border bg-card py-20 text-center text-muted-foreground shadow-xs">
        <CalendarRange
          aria-hidden
          className="size-12 rounded-xl bg-accent p-3 text-primary"
        />
        이 달에는 일정이 없습니다.
      </p>
    )
  return (
    <ol className="@container/agenda divide-y overflow-hidden rounded-2xl border bg-card shadow-xs">
      {days.map((day) => {
        const items = inMonth.filter((event) => listDay(event, month) === day)
        const dayHolidays = marked.filter((holiday) => holiday.day === day)
        const dayLeaves = away
          .filter((item) => item.day === day)
          .map((item) => item.leave)
        return (
          <li key={day} className="grid @3xl:grid-cols-[9rem_minmax(0,1fr)]">
            <h3 className="flex flex-wrap items-center gap-2 bg-muted/50 px-4 py-3 font-semibold @3xl:items-start @3xl:px-5 @3xl:py-4">
              {dayLabel(day)}
              <span className="text-[13px] text-primary @3xl:hidden">
                {items.length > 0 && `${items.length}건`}
              </span>
              <span className="contents @3xl:hidden">
                <HolidayNames holidays={dayHolidays} />
              </span>
            </h3>
            <div className="@container/row min-w-0 divide-y @3xl:border-l">
              {dayHolidays.length > 0 && (
                <div className="hidden flex-wrap gap-2 px-5 py-4 @3xl/agenda:flex">
                  <HolidayNames holidays={dayHolidays} />
                </div>
              )}
              {items.map((event) => (
                <EventItem
                  key={event.id}
                  event={event}
                  period={
                    event.startsOn === event.endsOn
                      ? undefined
                      : periodLabel(event)
                  }
                  onOpen={() => onOpen(event)}
                />
              ))}
              {dayLeaves.length > 0 && <LeaveRows leaves={dayLeaves} />}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export function ScheduleView({
  month,
  today,
  checkedAt,
  space,
  events,
  holidays,
  members,
  leaves,
  notice,
}: ScheduleData & {
  month: string
  today: string
  /** 지금 내용을 새로 읽지 못할 때의 안내 */
  notice?: React.ReactNode
}) {
  const router = useRouter()
  const [syncing, startSync] = useTransition()
  const [view, setView] = useLocalStorageState<"month" | "list">(
    "schedule-view",
    { defaultValue: "month" }
  )
  const [scope, setScope] = useLocalStorageState<"all" | "mine">(
    "schedule-scope",
    { defaultValue: "all" }
  )
  // 앞뒤 달의 날짜도 고를 수 있어, 어느 달 화면에서 골랐는지 함께 둡니다.
  const [picked, setPicked] = useState<{ month: string; day: string }>()
  const [target, setTarget] = useState<Target>()
  const online = useOnline()
  // 입력 창이 열려 있으면 다시 읽지 않습니다. 읽지 못해 화면이 바뀌면 입력이 사라집니다.
  useRefreshOnReturn(target ? null : 15_000)

  const warning = online
    ? notice
    : "인터넷 연결이 끊겼습니다. 아래는 마지막으로 확인한 내용입니다."
  const selected =
    picked?.month === month
      ? picked.day
      : today.startsWith(month)
        ? today
        : `${month}-01`
  const shown = scope === "mine" ? events.filter((event) => event.mine) : events
  const dayEvents = eventsOn(shown, selected)
  const inMonth = eventsInMonth(shown, month)
  const dayHolidays = holidays.filter(({ day }) => day === selected)
  const shownLeaves =
    scope === "mine" ? leaves.filter((leave) => leave.mine) : leaves
  const dayLeaves = leavesOn(shownLeaves, selected, holidays)

  const create = (day: string) =>
    setTarget({ id: crypto.randomUUID(), day, initial: null })
  const open = (event: ScheduleEvent) =>
    setTarget({ id: event.id, day: event.startsOn, initial: event })
  const monthLink = (step: number, label: string, Icon: typeof ChevronLeft) => (
    <Link
      href={{
        pathname: "/schedule",
        query: { month: shiftMonth(month, step) },
      }}
      aria-label={label}
      className={cn(
        buttonVariants({ variant: "ghost", size: "icon-lg" }),
        "text-muted-foreground"
      )}
    >
      <Icon aria-hidden />
    </Link>
  )

  const status = (
    <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      <Building2 aria-hidden className="size-3.5 shrink-0" />
      <span className="truncate font-medium" title={space}>
        {space}
      </span>
      <span className="shrink-0 tabular-nums">· 마지막 확인 {checkedAt}</span>
    </span>
  )

  return (
    <>
      <OperatorPageHeader
        title="일정"
        className="min-w-0 flex-1 flex-row items-center justify-between gap-2 sm:items-center"
        actions={
          <>
            <div className="mr-2 hidden max-w-68 min-w-0 lg:flex">{status}</div>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="px-3"
              disabled={syncing || !online}
              onClick={() => startSync(() => router.refresh())}
            >
              <RefreshCw
                aria-hidden
                className={cn(syncing && "animate-spin")}
              />
              <span className="sr-only sm:not-sr-only">동기화</span>
            </Button>
            <Button
              type="button"
              size="lg"
              className="font-semibold"
              onClick={() => create(selected)}
            >
              <Plus aria-hidden className="size-[18px]" />새 일정
            </Button>
          </>
        }
      />
      <div className="@container/schedule flex min-w-0 flex-1 flex-col gap-3 rounded-b-2xl bg-background/70 p-4 lg:gap-4 lg:p-6">
        {warning && (
          <div
            role="status"
            className="rounded-xl bg-warning px-4 py-3 text-[13px] break-keep text-warning-foreground"
          >
            {warning}
          </div>
        )}
        <div className="flex flex-col gap-3 @2xl:flex-row @2xl:items-center @2xl:justify-between">
          <div className="flex items-center gap-2">
            <h2
              className="mr-auto text-xl font-bold tracking-tight tabular-nums @2xl:mr-2 @2xl:text-[22px]"
              aria-live="polite"
            >
              {formatDate(`${month}-01`, "yyyy년 M월")}
            </h2>
            <div className="flex items-center rounded-lg border bg-card">
              {monthLink(-1, "이전 달", ChevronLeft)}
              <span aria-hidden className="h-4 w-px bg-border" />
              {monthLink(1, "다음 달", ChevronRight)}
            </div>
            <Link
              href="/schedule"
              onClick={() => setPicked(undefined)}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "h-9.5 px-3.5"
              )}
            >
              오늘
            </Link>
          </div>
          <div className="flex items-center gap-2 @sm:gap-3">
            <Toggle
              label="보기 방식"
              value={view}
              options={[
                ["month", "월간"],
                ["list", "목록"],
              ]}
              onChange={setView}
            />
            <Toggle
              label="보는 범위"
              value={scope}
              options={[
                ["all", "전체"],
                ["mine", "내 일정"],
              ]}
              onChange={setScope}
            />
          </div>
        </div>
        <div className="flex justify-end lg:hidden">{status}</div>

        {view === "month" ? (
          <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_clamp(17rem,25%,21rem)]">
            <MonthGrid
              month={month}
              today={today}
              selected={selected}
              events={shown}
              leaves={shownLeaves}
              holidays={holidays}
              onSelect={(day) => setPicked({ month, day })}
              onOpen={open}
            />
            <div className="grid min-w-0 items-start gap-4 @xl:grid-cols-[minmax(0,1fr)_16rem] @4xl:grid-cols-1">
              <section
                aria-label="선택한 날의 일정"
                className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-xs"
              >
                <div className="flex items-center justify-between gap-2 px-4 py-3.5">
                  <h3 className="flex flex-wrap items-center gap-2 text-base font-bold tracking-tight">
                    {dayLabel(selected)}
                    <span className="text-sm font-semibold text-primary tabular-nums">
                      {dayEvents.length}건
                    </span>
                  </h3>
                  <Button
                    type="button"
                    variant="ghost"
                    className="gap-1 bg-accent text-primary hover:bg-highlight/60 hover:text-accent-foreground"
                    onClick={() => create(selected)}
                  >
                    <Plus aria-hidden />
                    추가
                  </Button>
                </div>
                {dayHolidays.length > 0 && (
                  <div className="-mt-1 flex flex-wrap gap-2 px-4 pb-4">
                    <HolidayNames holidays={dayHolidays} />
                  </div>
                )}
                <div className="@container/row divide-y border-t">
                  {dayEvents.map((event) => (
                    <EventItem
                      key={event.id}
                      event={event}
                      period={
                        event.startsOn === event.endsOn
                          ? undefined
                          : periodLabel(event)
                      }
                      onOpen={() => open(event)}
                    />
                  ))}
                  {dayLeaves.length > 0 && <LeaveRows leaves={dayLeaves} />}
                  {!dayEvents.length && !dayLeaves.length && (
                    <p className="flex flex-col items-center gap-3 px-4 py-8 text-center text-muted-foreground @4xl/schedule:py-12">
                      <CalendarRange
                        aria-hidden
                        className="size-12 rounded-xl bg-accent p-3 text-primary"
                      />
                      일정이 없습니다.
                    </p>
                  )}
                </div>
              </section>
              <EventListSummary events={inMonth} />
            </div>
          </div>
        ) : (
          <EventList
            month={month}
            events={inMonth}
            leaves={shownLeaves}
            holidays={holidays}
            onOpen={open}
          />
        )}
      </div>
      {target && (
        <EventDialog
          key={target.id}
          {...target}
          latest={events.find((event) => event.id === target.id)}
          members={members}
          onClose={() => setTarget(undefined)}
        />
      )}
    </>
  )
}
