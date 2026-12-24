import type { Metadata } from "next"
import Link from "next/link"

import { Authenticator } from "@/components/sections/auth/authenticator"
import { LogoutButton } from "@/components/sections/auth/logout"
import { loadOwnerFactors } from "@/lib/auth/mfa"

export const metadata: Metadata = { title: "관리자 2단계 인증" }

export default async function AuthenticatorPage() {
  const state = await loadOwnerFactors()
  return (
    <section
      className="grid flex-1 place-items-center px-4 py-8 sm:py-12"
      aria-labelledby="mfa-title"
    >
      <div className="w-full max-w-[480px]">
        {state && (state.canEnroll || state.authenticators.length > 0) ? (
          <Authenticator
            incoming={state.incoming}
            factors={state.authenticators}
            verified={state.verified}
            canEnroll={state.canEnroll}
          />
        ) : (
          <div className="rounded-2xl border bg-card p-8 shadow-sm">
            <h1 id="mfa-title" className="text-xl font-bold">
              Google OTP 등록 상태를 확인할 수 없습니다
            </h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              잠시 후 새로고침하거나 다시 로그인해 주세요.
            </p>
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-sm text-muted-foreground">
          <Link className="hover:underline" href="/quotes">
            업무 화면으로
          </Link>
          <span className="h-3 w-px bg-border" aria-hidden />
          <LogoutButton />
        </div>
      </div>
    </section>
  )
}
