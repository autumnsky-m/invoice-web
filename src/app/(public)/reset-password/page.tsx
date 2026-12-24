import { notFound } from "next/navigation"
import { emailAuthEnabled } from "@/config/auth"
import type { Metadata } from "next"

import { ResetPasswordForm } from "@/components/forms/auth-password-forms"
import { AuthFrame, AuthLink } from "@/components/sections/auth/auth-frame"

export const metadata: Metadata = { title: "비밀번호 설정" }

export default function ResetPasswordPage() {
  if (!emailAuthEnabled) notFound()
  return (
    <AuthFrame
      title="비밀번호 재설정"
      description="미리보기입니다. 새 비밀번호는 예시 값으로 입력해 주세요."
      footer={<AuthLink href="/login">로그인으로 돌아가기</AuthLink>}
    >
      <ResetPasswordForm change={false} />
    </AuthFrame>
  )
}
