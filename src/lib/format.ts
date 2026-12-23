import { format, formatDistanceToNow, parseISO } from "date-fns"
import { ko } from "date-fns/locale"

/**
 * 날짜·숫자 표시 포맷 모음 (date-fns + Intl 사용, 직접 계산하지 않음)
 */

type DateInput = Date | string | number

/**
 * 문자열은 date-fns `parseISO`로 해석합니다.
 * "2026-12-07"처럼 날짜만 있는 문자열을 로컬 자정으로 해석하므로
 * 서버(UTC)와 브라우저(KST)의 표시 날짜가 달라지지 않습니다.
 */
function toDate(date: DateInput) {
  return typeof date === "string" ? parseISO(date) : new Date(date)
}

/** 날짜 포맷 — 기본 예: "2026년 12월 7일" */
export function formatDate(date: DateInput, pattern = "yyyy년 M월 d일") {
  return format(toDate(date), pattern, { locale: ko })
}

const koreaDateTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

/** 작성일과 발행일에 사용하는 한국 달력 날짜를 YYYY-MM-DD로 반환합니다. */
export function koreaDate(value: Date) {
  const parts = koreaDateTime.formatToParts(value)
  const part = (type: "year" | "month" | "day") =>
    parts.find((entry) => entry.type === type)?.value
  return `${part("year")}-${part("month")}-${part("day")}`
}

/** 절대 시각을 서버와 브라우저에서 동일한 한국 시간으로 표시합니다. */
export function formatKoreaDateTime(date: DateInput) {
  return koreaDateTime.format(toDate(date))
}

/** 상대 시간 — 예: "3일 전" (현재 시각 기준이므로 클라이언트 컴포넌트에서 사용 권장) */
export function formatRelative(date: DateInput) {
  return formatDistanceToNow(toDate(date), { addSuffix: true, locale: ko })
}

const currencyFormatter = new Intl.NumberFormat("ko-KR", {
  style: "currency",
  currency: "KRW",
})

/** 통화 — 예: "₩1,234,000" */
export function formatCurrency(value: number) {
  return currencyFormatter.format(value)
}

const numberFormatter = new Intl.NumberFormat("ko-KR")

/** 천 단위 구분 숫자 — 예: "12,345" */
export function formatNumber(value: number) {
  return numberFormatter.format(value)
}

// 초과 자릿수도 입력란에 남겨 두어 반올림 전에 입력 오류를 안내합니다.
export const percentFormat: Intl.NumberFormatOptions = {
  style: "percent",
  maximumSignificantDigits: 21,
}
const percentFormatter = new Intl.NumberFormat("ko-KR", percentFormat)

export function formatPercent(value: number) {
  return percentFormatter.format(value)
}
