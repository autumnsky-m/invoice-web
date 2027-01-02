"use client"

import { differenceInCalendarDays, parseISO } from "date-fns"
import {
  ArrowUpRight,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  Clock3,
  MapPin,
  Plus,
} from "lucide-react"
import Link from "next/link"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { guardNavigation } from "@/hooks/use-unsaved-guard"
import { formatDate } from "@/lib/format"
import { afterDays, upcomingEvents } from "@/lib/home/agenda"
import {
  dayLabel,
  kindChips,
  kindDots,
  kindLabels,
  periodLabel,
  timeLabel,
} from "@/lib/schedule/labels"
import { eventsOn } from "@/lib/schedule/month"
import type { ScheduleData, ScheduleEvent } from "@/lib/schedule/types"
import { cn } from "@/lib/utils"

type Props = {
  today: string
  data: ScheduleData
  open: (item: ScheduleEvent) => void
  create: (day: string) => void
  disabled: boolean
}
const panel = "min-w-0 rounded-2xl border bg-card shadow-xs"
const row =
  "group flex w-full min-w-0 items-center gap-3 rounded-xl p-3 text-left transition-colors hover:bg-background focus-visible:outline-ring sm:gap-4 sm:px-4"
const arrow =
  "size-4 shrink-0 text-muted-foreground/70 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"

function CardTitle({
  children,
  count,
}: {
  children: React.ReactNode
  count: number
}) {
  return (
    <h2 className="flex items-baseline gap-2 text-lg font-bold tracking-tight">
      {children}
      <span className="text-sm font-semibold text-primary tabular-nums">
        {count}건
      </span>
    </h2>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center text-sm break-keep text-muted-foreground">
      <CalendarRange
        aria-hidden
        className="size-12 rounded-2xl bg-accent p-3 text-primary"
      />
      {children}
    </div>
  )
}

export function AgendaCards({ today, data, open, create, disabled }: Props) {
  const [selected, setSelected] = useState(today)
  const { events, holidays } = data
  const agenda = eventsOn(events, selected)
  const upcoming = upcomingEvents(events, today)
  const days = Array.from({ length: 7 }, (_, i) => afterDays(today, i))
  const holiday = holidays
    .filter((h) => h.day === selected)
    .map((h) => h.name)
    .join(" · ")
  return (
    <div className="grid min-w-0 items-start gap-4 @4xl/home:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] @5xl/home:gap-5">
      <section className={panel} aria-label="일정">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-6 sm:pt-5">
          <CardTitle count={agenda.length}>
            {selected === today ? "오늘 일정" : dayLabel(selected) + " 일정"}
          </CardTitle>
          <Link
            href={{
              pathname: "/schedule",
              query: { month: selected.slice(0, 7), day: selected },
            }}
            onNavigate={guardNavigation}
            className="inline-flex min-h-9 items-center gap-1 text-[13px] font-medium text-muted-foreground hover:text-primary"
          >
            일정 보기
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div
          className="mx-3 mt-3 grid grid-cols-7 gap-1 rounded-2xl bg-background p-1.5 sm:mx-5 sm:gap-2 sm:p-2"
          role="group"
          aria-label="날짜 선택"
        >
          {days.map((day) => {
            const active = day === selected
            const items = eventsOn(events, day)
            const off = holidays.some((h) => h.day === day)
            const weekday = formatDate(day, "EEE")
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelected(day)}
                aria-label={dayLabel(day) + " 일정 " + items.length + "건"}
                aria-pressed={active}
                className={cn(
                  "flex min-w-0 flex-col items-center gap-1 rounded-xl py-2 text-sm font-semibold tabular-nums transition-colors focus-visible:outline-ring sm:py-2.5",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "hover:bg-accent"
                )}
              >
                <span
                  className={cn(
                    "text-xs font-medium",
                    active
                      ? "text-primary-foreground/90"
                      : off || weekday === "일"
                        ? "text-destructive"
                        : "text-muted-foreground"
                  )}
                >
                  {weekday}
                </span>
                <span className="text-base font-bold">
                  {formatDate(day, "d")}
                </span>
                <span className="flex h-1 items-center gap-0.5" aria-hidden>
                  {items.slice(0, 3).map((item) => (
                    <span
                      key={item.id}
                      className={cn(
                        "size-1 rounded-full",
                        active ? "bg-card" : kindDots[item.kind]
                      )}
                    />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
        {holiday && (
          <div className="mx-5 mt-3 text-[13px] font-medium text-destructive">
            {holiday}
          </div>
        )}
        {agenda.length ? (
          <ul className="divide-y px-2 py-2 sm:px-3">
            {agenda.map((item) => (
              <li key={item.id} className="py-1">
                <button
                  type="button"
                  className={row}
                  onClick={() => open(item)}
                >
                  <span className="grid w-11 shrink-0 gap-1 text-sm font-semibold tabular-nums sm:w-14 sm:text-base">
                    {item.startsAt ?? "종일"}
                    {item.endsAt && (
                      <span className="text-xs font-normal text-muted-foreground sm:text-[13px]">
                        {item.endsAt}
                      </span>
                    )}
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "w-[3px] shrink-0 self-stretch rounded-full",
                      kindDots[item.kind]
                    )}
                  />
                  <span className="grid min-w-0 flex-1 gap-1.5">
                    <span className="flex min-w-0 flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-xs font-semibold",
                          kindChips[item.kind]
                        )}
                      >
                        {kindLabels[item.kind]}
                      </span>
                      <span className="min-w-0 text-[15px] font-semibold wrap-anywhere">
                        {item.title}
                      </span>
                    </span>
                    {item.startsOn !== item.endsOn && (
                      <span className="text-xs text-muted-foreground">
                        {periodLabel(item)}
                      </span>
                    )}
                    {item.place && (
                      <span className="flex items-center gap-1 text-[13px] text-muted-foreground">
                        <MapPin aria-hidden className="size-3.5 shrink-0" />
                        <span className="truncate">{item.place}</span>
                      </span>
                    )}
                  </span>
                  <ChevronRight aria-hidden className={arrow} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>
            {selected === today
              ? "오늘은 등록된 일정이 없습니다."
              : "이날은 등록된 일정이 없습니다."}
          </Empty>
        )}
        <div className="border-t p-2 sm:px-4">
          <Button
            type="button"
            variant="ghost"
            className="h-10 w-full text-primary hover:bg-accent hover:text-primary"
            disabled={disabled}
            onClick={() => create(selected)}
          >
            <Plus aria-hidden />
            {selected === today
              ? "오늘 일정 추가"
              : dayLabel(selected) + " 일정 추가"}
          </Button>
        </div>
      </section>
      <section className={panel} aria-label="다가오는 행사">
        <div className="flex flex-wrap items-center justify-between gap-1 px-4 pt-4 pb-2 sm:px-6 sm:pt-5">
          <CardTitle count={upcoming.length}>다가오는 행사</CardTitle>
          <span className="inline-flex min-h-9 items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays aria-hidden className="size-3.5" />
            향후 30일
          </span>
        </div>
        {upcoming.length ? (
          <ul className="divide-y px-2 pb-2 sm:px-3">
            {upcoming.map((item) => {
              const left = differenceInCalendarDays(
                parseISO(item.startsOn),
                parseISO(today)
              )
              return (
                <li key={item.id} className="py-1">
                  <button
                    type="button"
                    className={row}
                    onClick={() => open(item)}
                  >
                    <span className="flex w-12 shrink-0 flex-col items-center gap-0.5 rounded-xl bg-accent py-2 text-accent-foreground">
                      <span className="text-xs font-medium">
                        {formatDate(item.startsOn, "M월")}
                      </span>
                      <span className="text-xl leading-6 font-bold tabular-nums">
                        {formatDate(item.startsOn, "d")}
                      </span>
                    </span>
                    <span className="grid min-w-0 flex-1 gap-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="min-w-0 truncate text-[15px] font-semibold">
                          {item.title}
                        </span>
                        <span
                          className={cn(
                            "rounded-md px-1.5 py-0.5 text-xs font-semibold",
                            left === 1
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {left === 1 ? "내일" : "D-" + left}
                        </span>
                      </span>
                      <span className="flex items-center gap-1 text-[13px] text-muted-foreground">
                        <Clock3 aria-hidden className="size-3.5" />
                        {formatDate(item.startsOn, "EEE")} · {timeLabel(item)}
                      </span>
                      {item.place && (
                        <span className="truncate text-[13px] text-muted-foreground">
                          {item.place}
                        </span>
                      )}
                    </span>
                    <ChevronRight aria-hidden className={arrow} />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <Empty>앞으로 30일 동안 예정된 행사가 없습니다.</Empty>
        )}
      </section>
    </div>
  )
}
