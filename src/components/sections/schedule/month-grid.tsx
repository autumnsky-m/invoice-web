import { parseISO } from "date-fns"

import { leaveNames, leavesOn } from "@/lib/leave/calendar"
import type { TeamLeave } from "@/lib/leave/rpc"
import {
  dayLabel,
  kindChips,
  kindDots,
  kindLabels,
  timeLabel,
} from "@/lib/schedule/labels"
import { eventsOn, monthDays } from "@/lib/schedule/month"
import type { Holiday, ScheduleEvent } from "@/lib/schedule/types"
import { cn } from "@/lib/utils"

const weekdays = ["일", "월", "화", "수", "목", "금", "토"]
const SHOWN = 3

function CalendarEvent({
  event,
  day,
  joined,
  span,
  single,
  onOpen,
}: {
  event: ScheduleEvent
  day: string
  joined: boolean
  span: number
  single: boolean
  onOpen: (event: ScheduleEvent) => void
}) {
  const showTimeBelow =
    single && event.startsAt && event.startsOn === event.endsOn
  return (
    <li className={cn("relative h-6", showTimeBelow && "h-10")}>
      <button
        type="button"
        aria-label={`${dayLabel(day)} ${kindLabels[event.kind]} ${event.title}`}
        title={event.title}
        onClick={() => onOpen(event)}
        className={cn(
          "pointer-events-auto absolute inset-y-0 cursor-pointer rounded-md text-left text-xs font-medium transition-colors outline-none hover:ring-1 hover:ring-current/40 focus-visible:ring-2 focus-visible:ring-ring",
          kindChips[event.kind],
          joined ? "-left-px rounded-l-none" : "left-1 @3xl:left-1.5",
          span > 1 ? "right-0 rounded-r-none" : "right-1 @3xl:right-1.5"
        )}
      >
        {!joined && (
          <span
            className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center gap-1 pr-0.5 @3xl:pr-1"
            style={{ width: `${span * 100}%` }}
          >
            <span
              className={cn(
                "my-1 w-0.75 shrink-0 self-stretch rounded-full",
                kindDots[event.kind]
              )}
            />
            <span
              className={cn(
                "flex min-w-0 items-center gap-1",
                showTimeBelow && "flex-col-reverse items-start gap-0"
              )}
            >
              {event.startsAt && (
                <span className="max-w-full shrink-0 truncate text-[11px] tabular-nums @max-2xl:tracking-tight">
                  {showTimeBelow ? timeLabel(event) : event.startsAt}
                </span>
              )}
              <span className="max-w-full truncate font-semibold">
                {event.title}
              </span>
            </span>
          </span>
        )}
      </button>
    </li>
  )
}

export function MonthGrid({
  month,
  today,
  selected,
  events,
  leaves,
  holidays,
  onSelect,
  onOpen,
}: {
  month: string
  today: string
  selected: string
  events: ScheduleEvent[]
  leaves: TeamLeave[]
  holidays: Holiday[]
  onSelect: (day: string) => void
  onOpen: (event: ScheduleEvent) => void
}) {
  const cells = monthDays(month).map((day) => ({
    day,
    list: eventsOn(events, day),
  }))
  return (
    <div className="@container min-w-0 overflow-hidden rounded-2xl border bg-card shadow-xs">
      <div
        aria-hidden
        className="grid grid-cols-7 border-b bg-muted/60 text-center text-xs font-semibold text-muted-foreground @xl:text-[13px]"
      >
        {weekdays.map((name, index) => (
          <div
            key={name}
            className={cn(
              "py-2.5",
              index === 0 && "text-destructive",
              index === 6 && "text-primary"
            )}
          >
            {name}
            <span className="hidden @xl:inline">요일</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px bg-border @xl:min-h-104 @4xl/schedule:min-h-[clamp(26rem,100dvh-15rem,56rem)]">
        {cells.map(({ day, list }, index) => {
          const names = holidays.filter((holiday) => holiday.day === day)
          const away = leaveNames(leavesOn(leaves, day, holidays))
          const weekday = parseISO(day).getDay()
          const outside = !day.startsWith(month)
          return (
            <div
              key={day}
              className={cn(
                "relative min-h-13 min-w-0 bg-card py-1.5 transition-colors hover:bg-accent/40 @md:min-h-16 @xl:min-h-18",
                outside && "bg-background",
                day === selected && "bg-accent/70 hover:bg-accent/80"
              )}
            >
              <button
                type="button"
                aria-pressed={day === selected}
                aria-label={[
                  dayLabel(day),
                  ...names.map(({ name }) => name),
                  `일정 ${list.length}건`,
                  ...(away.length ? [`휴가 ${away.length}명`] : []),
                ].join(", ")}
                onClick={() => onSelect(day)}
                className="absolute inset-0 cursor-pointer rounded-md focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring aria-pressed:ring-2 aria-pressed:ring-primary/70 aria-pressed:ring-inset"
              />
              <div
                aria-hidden
                className={cn(
                  "pointer-events-none relative flex items-center justify-center gap-1 @xl:justify-start @xl:px-1 @3xl:px-1.5",
                  outside && day !== today && "opacity-45"
                )}
              >
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-[13px] font-medium tabular-nums @xl:text-sm @3xl:size-7",
                    weekday === 6 && "text-primary",
                    (weekday === 0 || names.length > 0) && "text-destructive",
                    day === selected && "font-bold",
                    day === today &&
                      "bg-primary font-bold text-primary-foreground"
                  )}
                >
                  {Number(day.slice(8))}
                </span>
                {names.length > 0 && (
                  <span className="hidden min-w-0 truncate text-[11px] font-medium text-destructive @xl:block @3xl:text-xs">
                    {names.map(({ name }) => name).join(", ")}
                  </span>
                )}
              </div>
              <div
                aria-hidden
                className="pointer-events-none relative mt-1 flex flex-wrap justify-center gap-1 @xl:hidden"
              >
                {list.slice(0, 4).map((event) => (
                  <span
                    key={event.id}
                    className={cn(
                      "size-1.5 rounded-full",
                      kindDots[event.kind]
                    )}
                  />
                ))}
                {away.length > 0 && (
                  <span className="size-1.5 rounded-full border border-muted-foreground" />
                )}
              </div>
              {away.length > 0 && (
                <p
                  aria-hidden
                  className="pointer-events-none relative mt-1 hidden truncate px-1.5 text-[11px] font-medium text-muted-foreground @xl:block"
                >
                  휴가 {away[0]}
                  {away.length > 1 && ` 외 ${away.length - 1}명`}
                </p>
              )}
              <ul className="pointer-events-none relative mt-1 hidden space-y-1 @xl:block">
                {list.slice(0, SHOWN).map((event, slot) => {
                  // 같은 주의 같은 줄에 이어지는 일정은 제목만 한 번 표시합니다.
                  // 각 날짜의 버튼은 그대로 두어 어느 칸에서든 열 수 있습니다.
                  const joined =
                    weekday > 0 && cells[index - 1].list[slot]?.id === event.id
                  let span = 1
                  while (
                    weekday + span < 7 &&
                    cells[index + span].list[slot]?.id === event.id
                  )
                    span++
                  return (
                    <CalendarEvent
                      key={event.id}
                      event={event}
                      day={day}
                      joined={joined}
                      span={span}
                      single={list.length === 1}
                      onOpen={onOpen}
                    />
                  )
                })}
                {list.length > SHOWN && (
                  <li className="px-2 text-xs font-medium text-primary">
                    +{list.length - SHOWN}건 더
                  </li>
                )}
              </ul>
            </div>
          )
        })}
      </div>
    </div>
  )
}
