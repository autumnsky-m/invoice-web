import type { Metadata } from "next"

import { LoginForm } from "@/components/forms/login-form"
import {
  AuthFrame,
  AuthLink,
  GoogleOption,
} from "@/components/sections/auth/auth-frame"

export const metadata: Metadata = {
  title: "로그인",
}

export default function LoginPage() {
  return (
    <AuthFrame
      title="로그인"
      description="로그인 미리보기입니다. 예시 값으로 확인해 주세요."
      footer={
        <>
          <AuthLink href="/forgot-password">비밀번호 찾기</AuthLink>
          <span aria-hidden className="mx-2 h-3 w-px bg-border" />
          <AuthLink href="/signup">회원가입</AuthLink>
        </>
      }
    >
      <LoginForm />
      <GoogleOption />
    </AuthFrame>
  )
}
