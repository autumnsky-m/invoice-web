import { CalendarDays, ChevronRight, Clock3, MapPin, Users } from "lucide-react"

import { kindChips, kindLabels, timeLabel } from "@/lib/schedule/labels"
import type { ScheduleEvent } from "@/lib/schedule/types"
import { cn } from "@/lib/utils"

/** 선택한 날과 목록 보기에서 쓰는 일정 한 줄 */
export function EventItem({
  event,
  period,
  onOpen,
}: {
  event: ScheduleEvent
  /** 여러 날 일정의 기간 */
  period?: string
  onOpen: () => void
}) {
  const people = event.attendees.map(({ name }) => name).join(", ")
  const time = timeLabel(event)
  const details = [
    kindLabels[event.kind],
    period,
    time,
    event.place,
    people,
  ].filter(Boolean)
  return (
    <button
      type="button"
      aria-label={`${event.title} ${details.join(" · ")}`}
      onClick={onOpen}
      className="group/event flex w-full min-w-0 cursor-pointer items-center gap-2 px-4 py-4 text-left transition-colors outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset @lg/row:gap-4 @lg/row:px-5"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 wrap-anywhere break-keep @lg/row:flex-row @lg/row:items-center @lg/row:gap-5">
        <span className="flex shrink-0 items-center gap-2 @lg/row:flex-row-reverse @lg/row:gap-4">
          <span
            className={cn(
              "rounded-md px-2 py-0.5 text-xs font-semibold",
              kindChips[event.kind]
            )}
          >
            {kindLabels[event.kind]}
          </span>
          <span className="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground tabular-nums @lg/row:w-26">
            <Clock3 aria-hidden className="size-3.5" />
            {time}
          </span>
        </span>
        <span className="grid min-w-0 flex-1 gap-1.5 @3xl/row:grid-cols-[minmax(0,1fr)_45%] @3xl/row:items-center @3xl/row:gap-4">
          <span className="grid gap-1 text-[15px] font-semibold tracking-tight group-hover/event:text-primary">
            <span>{event.title}</span>
            {period && (
              <span className="flex items-start gap-1.5 text-xs font-normal text-muted-foreground">
                <CalendarDays
                  aria-hidden
                  className="mt-0.5 size-3.5 shrink-0"
                />
                {period}
              </span>
            )}
          </span>
          {(event.place || people) && (
            <span className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
              {event.place && (
                <span className="flex items-start gap-1.5">
                  <MapPin aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  {event.place}
                </span>
              )}
              {people && (
                <span className="flex items-start gap-1.5">
                  <Users aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  {people}
                </span>
              )}
            </span>
          )}
        </span>
      </span>
      <ChevronRight
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground/65 group-hover/event:text-primary"
      />
    </button>
  )
}
