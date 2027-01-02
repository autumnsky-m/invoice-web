import {
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  parseISO,
} from "date-fns"

type Period = { startsOn: string; endsOn: string }
type Holidays = { day: string }[]

const toDay = (date: Date) => format(date, "yyyy-MM-dd")

/** 그 달의 첫날과 마지막 날 */
export function monthRange(month: string) {
  const from = month + "-01"
  return { from, to: toDay(endOfMonth(parseISO(from))) }
}

// 토·일과 휴일은 휴가 일수를 쓰지 않으므로 쉬는 사람으로 표시하지 않습니다.
function isWorkday(day: string, holidays: Holidays) {
  const weekday = getDay(parseISO(day))
  return (
    weekday > 0 && weekday < 6 && !holidays.some((item) => item.day === day)
  )
}

/** 그날 휴가인 항목 */
export function leavesOn<T extends Period>(
  leaves: T[],
  day: string,
  holidays: Holidays
) {
  if (!isWorkday(day, holidays)) return []
  return leaves.filter((item) => item.startsOn <= day && item.endsOn >= day)
}

/** 쉬는 사람의 이름. 같은 날 두 번 신청한 사람은 한 명으로 셉니다. */
export function leaveNames(leaves: { memberId: string; name: string }[]) {
  return [...new Map(leaves.map((item) => [item.memberId, item.name])).values()]
}

/** 목록 보기에서 휴가를 둘 날: 그 달에서 처음 쉬는 근무일. 없으면 null입니다. */
export function leaveListDay(leave: Period, month: string, holidays: Holidays) {
  const { from, to } = monthRange(month)
  const start = leave.startsOn > from ? leave.startsOn : from
  const end = leave.endsOn < to ? leave.endsOn : to
  if (start > end) return null
  const days = eachDayOfInterval({
    start: parseISO(start),
    end: parseISO(end),
  }).map(toDay)
  return days.find((day) => isWorkday(day, holidays)) ?? null
}
