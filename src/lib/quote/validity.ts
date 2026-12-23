import { koreaDate } from "@/lib/format"

/** 달력 날짜의 덧셈은 서버 현지 시각과 분리하고 만료일 다음 날부터 만료로 봅니다. */
export function quoteValidity(issueDate: string, validDays: number, now: Date) {
  const expiry = new Date(issueDate + "T00:00:00Z")
  expiry.setUTCDate(expiry.getUTCDate() + validDays)
  const today = Date.parse(koreaDate(now) + "T00:00:00Z")
  return {
    expiresOn: expiry.toISOString().split("T")[0],
    isExpired: today > expiry.getTime(),
  }
}
