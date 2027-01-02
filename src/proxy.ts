import { type NextRequest, NextResponse } from "next/server"

import { emailAuthEnabled, emailRoutes } from "@/config/auth"
import { refreshSession } from "@/lib/supabase/proxy"

export function proxy(request: NextRequest) {
  if (!emailAuthEnabled && emailRoutes.includes(request.nextUrl.pathname)) {
    return new NextResponse("페이지를 찾을 수 없습니다.", {
      status: 404,
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    })
  }
  return refreshSession(request)
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/invite/:path*",
    "/account/:path*",
    "/home",
    "/api/notifications",
    "/quotes/:path*",
    "/minutes/:path*",
    "/schedule/:path*",
    "/leave/:path*",
    "/supplier/:path*",
    "/trash/:path*",
    "/admin/:path*",
    "/signup",
    "/verify-email",
    "/forgot-password",
    "/reset-password",
  ],
}
