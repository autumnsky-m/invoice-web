import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfWeek,
} from "date-fns"

// 날짜는 "2027-03-02" 문자열로 다뤄 시간대에 따라 하루가 밀리지 않게 합니다.
const toDay = (date: Date) => format(date, "yyyy-MM-dd")

/** 주소의 ?month= 값. 형식이 다르면 오늘이 속한 달입니다. */
export function toMonth(value: unknown, today: string) {
  return typeof value === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value)
    ? value
    : today.slice(0, 7)
}

export function shiftMonth(month: string, step: number) {
  return format(addMonths(parseISO(month + "-01"), step), "yyyy-MM")
}

/** 월간 달력에 보이는 날짜. 일요일에 시작하고 그 달이 걸친 주를 모두 채웁니다. */
export function monthDays(month: string) {
  const first = parseISO(month + "-01")
  return eachDayOfInterval({
    start: startOfWeek(first),
    end: endOfWeek(endOfMonth(first)),
  }).map(toDay)
}

type Period = { startsOn: string; endsOn: string }

export function eventsOn<T extends Period>(events: T[], day: string) {
  return events.filter((event) => event.startsOn <= day && event.endsOn >= day)
}

/** 그 달에 하루라도 걸친 일정. 달력에 함께 읽은 앞뒤 달의 일정은 뺍니다. */
export function eventsInMonth<T extends Period>(events: T[], month: string) {
  return events.filter(
    (event) =>
      event.startsOn.slice(0, 7) <= month && event.endsOn.slice(0, 7) >= month
  )
}

/** 목록에서 일정을 둘 날짜. 지난달부터 이어진 일정은 1일에 둡니다. */
export function listDay(event: Period, month: string) {
  const first = month + "-01"
  return event.startsOn < first ? first : event.startsOn
}
