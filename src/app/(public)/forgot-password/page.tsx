import { notFound } from "next/navigation"
import { emailAuthEnabled } from "@/config/auth"
import type { Metadata } from "next"

import { ForgotPasswordForm } from "@/components/forms/auth-password-forms"
import { AuthFrame, AuthLink } from "@/components/sections/auth/auth-frame"

export const metadata: Metadata = { title: "비밀번호 찾기" }

export default function ForgotPasswordPage() {
  if (!emailAuthEnabled) notFound()
  return (
    <AuthFrame
      title="비밀번호 찾기"
      description="비밀번호 재설정 링크를 받을 가입 이메일을 입력해 주세요."
      footer={<AuthLink href="/login">로그인으로 돌아가기</AuthLink>}
    >
      <ForgotPasswordForm />
    </AuthFrame>
  )
}
