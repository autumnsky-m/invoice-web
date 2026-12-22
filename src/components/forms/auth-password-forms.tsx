"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowRight } from "lucide-react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { useBoolean } from "usehooks-ts"

import {
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordValues,
  type ResetPasswordValues,
} from "@/lib/validations/auth"

import { AuthField, AuthForm } from "./auth-fields"

export function ForgotPasswordForm() {
  const requested = useBoolean()
  const { control, handleSubmit } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  })

  return (
    <>
      <AuthForm
        submitLabel="재설정 메일 보내기"
        onSubmit={handleSubmit(requested.setTrue)}
        onChange={requested.setFalse}
      >
        <AuthField
          control={control}
          name="email"
          label="이메일"
          autoComplete="email"
          placeholder="name@example.com"
        />
      </AuthForm>
      {requested.value && (
        <div
          role="status"
          className="space-y-2 rounded-xl bg-accent/60 p-4 text-sm leading-6 break-keep"
        >
          <p>
            이메일 연동 후에는 가입한 주소로 재설정 링크를 보냅니다. 지금은
            메일이 발송되지 않습니다.
          </p>
          <Link
            href="/reset-password"
            className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
          >
            비밀번호 재설정 예시 보기{" "}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      )}
    </>
  )
}

export function ResetPasswordForm({ change }: { change: boolean }) {
  const requested = useBoolean()
  const { control, handleSubmit, reset } = useForm<ResetPasswordValues>({
    resolver: zodResolver(change ? changePasswordSchema : resetPasswordSchema),
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
  })

  function showPreview() {
    reset()
    requested.setTrue()
  }

  return (
    <>
      <AuthForm
        submitLabel={change ? "비밀번호 변경" : "비밀번호 재설정"}
        onSubmit={handleSubmit(showPreview)}
        onChange={requested.setFalse}
      >
        {change && (
          <AuthField
            control={control}
            name="currentPassword"
            label="현재 비밀번호"
            autoComplete="current-password"
            placeholder="현재 비밀번호를 입력해 주세요"
          />
        )}
        <AuthField
          control={control}
          name="password"
          label="새 비밀번호"
          autoComplete="new-password"
          placeholder="8자 이상 입력해 주세요"
          revalidate="confirmPassword"
        />
        <AuthField
          control={control}
          name="confirmPassword"
          label="새 비밀번호 확인"
          autoComplete="new-password"
          placeholder="새 비밀번호를 다시 입력해 주세요"
        />
      </AuthForm>
      {requested.value && (
        <p
          role="status"
          className="rounded-xl bg-accent/60 p-4 text-sm leading-6 break-keep"
        >
          비밀번호 설정은 계정 연동 후 사용할 수 있습니다. 현재 비밀번호는
          변경되지 않았습니다.
        </p>
      )}
    </>
  )
}
