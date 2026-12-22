"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"

import { signupSchema, type SignupValues } from "@/lib/validations/auth"

import { AuthField, AuthForm } from "./auth-fields"

export function SignupForm() {
  const router = useRouter()
  const { control, handleSubmit, reset } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  })

  function openPreview() {
    reset()
    router.push("/verify-email")
  }

  return (
    <AuthForm submitLabel="회원가입" onSubmit={handleSubmit(openPreview)}>
      <AuthField
        control={control}
        name="name"
        label="이름"
        autoComplete="name"
        placeholder="이름을 입력해 주세요"
      />
      <AuthField
        control={control}
        name="email"
        label="이메일"
        autoComplete="email"
        placeholder="name@example.com"
      />
      <AuthField
        control={control}
        name="password"
        label="비밀번호"
        autoComplete="new-password"
        placeholder="8자 이상 입력해 주세요"
        revalidate="confirmPassword"
      />
      <AuthField
        control={control}
        name="confirmPassword"
        label="비밀번호 확인"
        autoComplete="new-password"
        placeholder="비밀번호를 다시 입력해 주세요"
      />
    </AuthForm>
  )
}
