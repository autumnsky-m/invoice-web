import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ResetPasswordForm } from "@/components/forms/auth-password-forms"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { AuthLink } from "@/components/sections/auth/auth-frame"
import { emailAuthEnabled } from "@/config/auth"
import { requireMember } from "@/lib/auth/session"

export const metadata: Metadata = { title: "비밀번호 변경" }

export default async function ChangePasswordPage() {
  if (!emailAuthEnabled) notFound()
  await requireMember()

  return (
    <>
      <OperatorPageHeader title="비밀번호 변경" />
      <div className="flex-1 bg-background/70 px-4 py-6 sm:p-7 lg:rounded-b-2xl lg:p-9">
        <section
          aria-label="비밀번호 설정"
          className="mx-auto grid max-w-md gap-5 rounded-2xl border bg-card px-5 py-6 shadow-xs sm:p-7"
        >
          <p className="text-sm leading-6 break-keep text-muted-foreground">
            미리보기에서는 비밀번호가 변경되지 않습니다. 예시 값으로 확인해
            주세요.
          </p>
          <ResetPasswordForm change />
          <div className="text-center text-sm">
            <AuthLink href="/account/settings">내 계정으로 돌아가기</AuthLink>
          </div>
        </section>
      </div>
    </>
  )
}
