"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { applyForMembership } from "@/lib/auth/actions"
import { googleApplicationSchema } from "@/lib/validations/auth"
import { AuthField, AuthForm } from "./auth-fields"

export function GoogleApplication({ name }: { name: string }) {
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(googleApplicationSchema),
    defaultValues: { name },
  })
  return (
    <AuthForm
      submitLabel={isSubmitting ? "신청 중…" : "가입 신청"}
      disabled={isSubmitting}
      onSubmit={handleSubmit(async (values) => {
        const message = await applyForMembership(values.name)
        setError("name", { message })
      })}
    >
      <AuthField
        control={control}
        name="name"
        label="이름"
        autoComplete="name"
        placeholder="이름을 입력해 주세요"
      />
      <p className="text-sm leading-6 break-keep text-muted-foreground">
        대표 관리자가 승인하면 서비스를 이용할 수 있습니다.
      </p>
    </AuthForm>
  )
}
