import { notFound } from "next/navigation"
import { emailAuthEnabled } from "@/config/auth"
import type { Metadata } from "next"

import { SignupForm } from "@/components/forms/auth-signup-form"
import {
  AuthFrame,
  AuthLink,
  GoogleOption,
} from "@/components/sections/auth/auth-frame"

export const metadata: Metadata = { title: "회원가입" }

export default function SignupPage() {
  if (!emailAuthEnabled) notFound()
  return (
    <AuthFrame
      title="회원가입"
      description="이메일 인증 후 관리자가 가입을 승인합니다. 미리보기에는 예시 값을 입력해 주세요."
      footer={
        <>
          이미 계정이 있으신가요? <AuthLink href="/login">로그인</AuthLink>
        </>
      }
    >
      <SignupForm />
      <GoogleOption />
    </AuthFrame>
  )
}
