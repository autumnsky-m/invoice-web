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

/** 신청 내역에서 고를 수 있는 해. 최근 해가 먼저입니다. */
export function historyYears(requests: Period[]) {
  const years = requests.map((item) => item.startsOn.slice(0, 4))
  return [...new Set(years)].sort().reverse()
}

/**
 * 상태 필터에 둘 상태인지. 승인 대기와 반려는 승인이 필요한 회사에만 있고,
 * 승인을 없앤 회사는 예전 기록이 남아 있을 때만 둡니다.
 */
export function hasStatusOption(
  status: string,
  requests: { status: string }[],
  approvalRequired: boolean
) {
  return (
    approvalRequired ||
    (status !== "pending" && status !== "rejected") ||
    requests.some((item) => item.status === status)
  )
}

/**
 * year는 "current", "all", 또는 "2026". status는 "all" 또는 신청 상태입니다.
 * "current"는 올해(지금 연차 기간이 지난해에 시작했으면 그때)부터 끝나는 신청과
 * 아직 승인을 기다리는 신청입니다.
 */
export function filterHistory<T extends Period & { status: string }>(
  requests: T[],
  { year, status }: { year: string; status: string },
  today: string,
  periodStart?: string
) {
  const newYear = `${today.slice(0, 4)}-01-01`
  const since = periodStart && periodStart < newYear ? periodStart : newYear
  return requests.filter((item) => {
    const inYear =
      year === "all" ||
      (year === "current"
        ? item.endsOn >= since || item.status === "pending"
        : item.startsOn.slice(0, 4) === year)
    return inYear && (status === "all" || item.status === status)
  })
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
