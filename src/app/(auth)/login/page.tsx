import type { Metadata } from "next"

import { LoginForm } from "@/components/forms/login-form"

export const metadata: Metadata = {
  title: "로그인",
}

/** 로그인 "/login" */
export default function LoginPage() {
  return <LoginForm />
}
