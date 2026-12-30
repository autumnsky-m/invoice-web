import { koreaDate } from "@/lib/format"

/** 달력 날짜의 덧셈은 서버 현지 시각과 분리하고 만료일 다음 날부터 만료로 봅니다. */
export function quoteValidity(issueDate: string, validDays: number, now: Date) {
  const expiry = new Date(issueDate + "T00:00:00Z")
  expiry.setUTCDate(expiry.getUTCDate() + validDays)
  // 날짜로 환산할 수 없는 큰 일수는 기간만 표시합니다.
  if (!Number.isFinite(expiry.getTime()))
    return { expiresOn: "", isExpired: false }
  const today = Date.parse(koreaDate(now) + "T00:00:00Z")
  return {
    expiresOn: expiry.toISOString().split("T")[0],
    isExpired: today > expiry.getTime(),
  }
}
