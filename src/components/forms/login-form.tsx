"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert } from "lucide-react"
import { useForm } from "react-hook-form"

import { FieldError } from "@/components/ui/field"
import { loginSchema, type LoginValues } from "@/lib/validations/auth"

import { AuthField, AuthForm } from "./auth-fields"

export function LoginForm() {
  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    shouldFocusError: true,
  })

  function showFailure() {
    setError("root", {
      type: "preview",
      message: "이메일 또는 비밀번호가 올바르지 않습니다.",
    })
  }

  return (
    <AuthForm
      submitLabel="로그인"
      onSubmit={handleSubmit(showFailure)}
      onChange={() => {
        if (errors.root) clearErrors("root")
      }}
    >
      {errors.root && (
        <FieldError className="flex items-start gap-2 rounded-lg bg-destructive/5 p-3 break-keep">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {errors.root.message}
        </FieldError>
      )}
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
        autoComplete="current-password"
        placeholder="비밀번호를 입력해 주세요"
      />
    </AuthForm>
  )
}
