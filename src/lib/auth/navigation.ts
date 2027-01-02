import { z } from "zod"

import type { MemberStatus } from "@/lib/members"

const destinations = [
  "/home",
  "/leave?tab=approve",
  "/quotes",
  "/minutes",
  "/schedule",
  "/leave",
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
// 직원 연차의 고정 탭과 초대 주소만 예외입니다. 로그인한 뒤 참여를 이어 가야 합니다.
export function returnPath(value: unknown) {
  const path = destinations.find((item) => item === value)
  if (path) return path
  if (typeof value === "string" && value.startsWith("/quotes/")) {
    const id = z.uuid().safeParse(value.slice(8))
    if (id.success) return `/quotes/${id.data}` as const
  }
  if (typeof value === "string" && value.startsWith("/minutes/")) {
    const id = z.uuid().safeParse(value.slice(9))
    if (id.success) return `/minutes/${id.data}` as const
  }
  if (typeof value === "string" && /^\/invite\/[a-f0-9]{48}$/.test(value))
    return value as `/invite/${string}`
  return "/home"
}

export function returnFromUrl({
  pathname,
  searchParams,
}: Pick<URL, "pathname" | "searchParams">) {
  return returnPath(
    pathname === "/leave" && searchParams.get("tab") === "approve"
      ? "/leave?tab=approve"
      : pathname
  )
}

// 저장 같은 POST는 proxy가 돌려보내지 않으므로 보던 화면의 주소로 복귀 경로를 만듭니다.
export function loginPath(from: string | null, expired = false) {
  const path =
    from && URL.canParse(from) ? returnFromUrl(new URL(from)) : "/home"
  const query = new URLSearchParams()
  if (expired) query.set("error", "expired")
  // 초대 토큰은 주소 인자에 남기지 않습니다.
  if (path !== "/home" && !path.startsWith("/invite/")) query.set("next", path)
  return query.size ? (`/login?${query.toString()}` as const) : "/login"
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

// closed: 삭제를 요청한 공간의 구성원
export type ViewerStatus =
  MemberStatus | "applicant" | "closed" | "signed-out" | "unavailable"

export function homeFor(status: ViewerStatus) {
  switch (status) {
    case "signed-out":
      return "/login"
    case "unavailable":
      return "/login?error=service"
    case "approved":
      return "/home"
    default:
      return "/account/status"
  }
}
