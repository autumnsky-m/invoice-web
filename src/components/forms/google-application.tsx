"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"

import { googleApplicationSchema } from "@/lib/validations/auth"
import { AuthField, AuthForm } from "./auth-fields"

export function GoogleApplication() {
  const router = useRouter()
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(googleApplicationSchema),
    defaultValues: { name: "윤하은" },
  })
  return (
    <AuthForm
      submitLabel="가입 신청"
      onSubmit={handleSubmit(() => router.push("/account/status"))}
    >
      <AuthField
        control={control}
        name="name"
        label="이름"
        autoComplete="name"
        placeholder="이름을 입력해 주세요"
      />
      <p className="text-sm leading-6 break-keep text-muted-foreground">
        관리자가 승인하면 서비스를 이용할 수 있습니다. 미리보기에서는 신청이
        접수되지 않습니다.
      </p>
    </AuthForm>
  )
}
