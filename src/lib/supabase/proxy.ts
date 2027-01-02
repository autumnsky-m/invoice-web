import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

import { returnFromUrl } from "@/lib/auth/navigation"
import { cookieOptions, supabaseConfig } from "./config"
import type { Database } from "./database.types"

export async function refreshSession(request: NextRequest) {
  const { url, key } = supabaseConfig()
  let response = NextResponse.next({ request })
  const client = createServerClient<Database>(url, key, {
    cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values, headers) {
        for (const { name, value } of values) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of values)
          response.cookies.set(name, value, options)
        for (const [name, value] of Object.entries(headers))
          response.headers.set(name, value)
      },
    },
  })
  const { data } = await client.auth.getClaims()
  const { pathname } = request.nextUrl
  // POST는 로그인 페이지로 재전송하지 않고 액션과 다운로드에서 직접 검사합니다.
  if (
    !data?.claims.sub &&
    pathname !== "/login" &&
    // 알림은 GET에서 미인증 상태도 JSON으로 응답합니다.
    pathname !== "/api/notifications" &&
    // 초대 화면은 로그인 전에도 열고, 토큰을 주소 인자로 옮기지 않습니다.
    !pathname.startsWith("/invite/") &&
    ["GET", "HEAD"].includes(request.method)
  ) {
    const login = request.nextUrl.clone()
    login.pathname = "/login"
    login.search = ""
    const next = returnFromUrl(request.nextUrl)
    if (next !== "/home") login.searchParams.set("next", next)
    const redirected = NextResponse.redirect(login)
    for (const cookie of response.cookies.getAll())
      redirected.cookies.set(cookie)
    for (const name of ["Expires", "Pragma"]) {
      const value = response.headers.get(name)
      if (value) redirected.headers.set(name, value)
    }
    response = redirected
  }
  response.headers.set("Cache-Control", "private, no-store")
  return response
}
