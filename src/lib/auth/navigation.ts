import { z } from "zod"

import type { MemberStatus } from "@/lib/members"

const destinations = [
  "/quotes",
  "/supplier",
  "/trash",
  "/account/team",
  "/account/mfa",
  "/account/settings",
  "/admin",
  "/admin/users",
  "/admin/roles",
  "/admin/history",
] as const

// 공유 토큰, 쿼리, 인증 경로를 로그인 복귀 주소로 전달하지 않습니다.
export function returnPath(value: unknown) {
  const path = destinations.find((item) => item === value)
  if (path) return path
  if (typeof value === "string" && value.startsWith("/quotes/")) {
    const id = z.uuid().safeParse(value.slice(8))
    if (id.success) return `/quotes/${id.data}` as const
  }
  return "/quotes"
}

export function loginOrigin(
  origin: string | null,
  site = process.env.NEXT_PUBLIC_SITE_URL
) {
  if (origin === "http://localhost:3000" || origin === "http://127.0.0.1:3211")
    return origin
  if (site && URL.canParse(site)) {
    const url = new URL(site)
    if (url.protocol === "https:" && url.origin === origin) return origin
  }
  return null
}

export type ViewerStatus =
  MemberStatus | "applicant" | "signed-out" | "unavailable"

export function homeFor(status: ViewerStatus) {
  switch (status) {
    case "signed-out":
      return "/login"
    case "unavailable":
      return "/login?error=service"
    case "approved":
      return "/quotes"
    default:
      return "/account/status"
  }
}
