import { formatDate } from "@/lib/format"
import type { EventKind } from "@/lib/validations/schedule"

import type { ScheduleEvent } from "./types"

export const kindLabels: Record<EventKind, string> = {
  event: "행사",
  meeting: "회의",
  outing: "외근",
  other: "기타",
}

export const kindChips: Record<EventKind, string> = {
  event: "bg-accent text-accent-foreground",
  meeting: "bg-success text-success-foreground",
  outing: "bg-warning text-warning-foreground",
  other: "bg-secondary text-foreground/80",
}

export const kindDots: Record<EventKind, string> = {
  event: "bg-primary",
  meeting: "bg-success-foreground/75",
  outing: "bg-warning-foreground/75",
  other: "bg-muted-foreground/80",
}

export function timeLabel({ startsAt, endsAt }: ScheduleEvent) {
  if (!startsAt) return "종일"
  return endsAt ? `${startsAt}–${endsAt}` : startsAt
}

export const dayLabel = (day: string) => formatDate(day, "M월 d일 (EEE)")

export function periodLabel({ startsOn, endsOn }: ScheduleEvent) {
  return startsOn === endsOn
    ? dayLabel(startsOn)
    : `${dayLabel(startsOn)} – ${dayLabel(endsOn)}`
}
