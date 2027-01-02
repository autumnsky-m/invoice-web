import { differenceInCalendarDays, parseISO } from "date-fns"
import { z } from "zod"

export const EVENT_KINDS = ["event", "meeting", "outing", "other"] as const
export type EventKind = (typeof EVENT_KINDS)[number]

const date = z.iso.date("날짜를 선택해 주세요.")
const time = z
  .string()
  .regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/, "시각을 다시 입력해 주세요.")

// 웹 DB의 save_event와 같은 규칙입니다.
export const eventSchema = z
  .object({
    kind: z.enum(EVENT_KINDS),
    title: z
      .string()
      .trim()
      .min(1, "제목을 입력해 주세요.")
      .max(100, "제목은 100자까지 입력할 수 있습니다."),
    startsOn: date,
    endsOn: date,
    startsAt: time,
    endsAt: time,
    place: z.string().trim().max(200, "장소는 200자까지 입력할 수 있습니다."),
    memo: z.string().max(2000, "메모는 2,000자까지 입력할 수 있습니다."),
    attendeeIds: z.array(z.guid()).max(100, "참석자는 100명까지입니다."),
  })
  .superRefine((value, context) => {
    const fail = (path: "endsOn" | "startsAt" | "endsAt", message: string) =>
      context.addIssue({ code: "custom", path: [path], message })
    const days = differenceInCalendarDays(
      parseISO(value.endsOn),
      parseISO(value.startsOn)
    )
    if (days < 0) fail("endsOn", "종료 날짜가 시작 날짜보다 빠릅니다.")
    if (days > 365) fail("endsOn", "일정은 1년까지 만들 수 있습니다.")
    if (value.endsAt && !value.startsAt)
      fail("startsAt", "시작 시각을 먼저 입력해 주세요.")
    if (days === 0 && value.startsAt && value.endsAt) {
      if (value.endsAt < value.startsAt)
        fail("endsAt", "끝 시각이 시작 시각보다 빠릅니다.")
    }
  })

export type EventValues = z.infer<typeof eventSchema>
