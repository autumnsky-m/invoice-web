"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Building2, ChevronRight, Link2, UserRound } from "lucide-react"
import { useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { actionFallback } from "@/lib/action-fallback"
import { createWorkspace, joinWithInvite } from "@/lib/auth/workspace-actions"
import {
  companyNameMaxLength,
  companySchema,
  inviteLinkSchema,
  nameMaxLength,
  profileSchema,
} from "@/lib/validations/auth"
import { AuthField, AuthForm } from "./auth-fields"

const offline = "보내지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요."

const choices = [
  {
    key: "company",
    icon: Building2,
    title: "회사 만들기",
    detail: "내가 대표 관리자가 되어 팀원을 초대합니다.",
  },
  {
    key: "invite",
    icon: Link2,
    title: "초대 링크로 참여",
    detail: "회사에서 받은 링크로 신청하고 승인을 기다립니다.",
  },
  {
    key: "personal",
    icon: UserRound,
    title: "개인으로 시작",
    detail: "혼자 씁니다. 승인 없이 바로 시작합니다.",
  },
] as const

type Choice = (typeof choices)[number]["key"]

const personalSchema = profileSchema.extend({
  agreed: z.boolean().refine(Boolean, "안내를 확인하고 체크해 주세요."),
})

export function WorkspaceStart({ name }: { name: string }) {
  const [choice, setChoice] = useState<Choice | null>(null)
  if (!choice)
    return (
      <ul className="grid gap-2.5">
        {choices.map(({ key, icon: Icon, title, detail }) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => setChoice(key)}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl border p-4 text-left hover:border-primary/50 hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon aria-hidden className="size-5 shrink-0 text-primary" />
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="text-[15px] font-semibold">{title}</span>
                <span className="text-[13px] leading-5 break-keep text-muted-foreground">
                  {detail}
                </span>
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0" />
            </button>
          </li>
        ))}
      </ul>
    )
  return (
    <div className="grid gap-3">
      {choice === "company" ? (
        <CompanyForm name={name} />
      ) : choice === "invite" ? (
        <InviteLinkForm name={name} />
      ) : (
        <PersonalForm name={name} />
      )}
      <Button type="button" variant="ghost" onClick={() => setChoice(null)}>
        다른 방법 선택
      </Button>
    </div>
  )
}

function CompanyForm({ name }: { name: string }) {
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(companySchema),
    defaultValues: { companyName: "", name },
  })
  return (
    <AuthForm
      submitLabel={isSubmitting ? "만드는 중…" : "회사 만들기"}
      disabled={isSubmitting}
      onSubmit={handleSubmit(async (values) => {
        const message = await createWorkspace("company", values).catch(
          actionFallback(offline)
        )
        setError("companyName", { message })
      })}
    >
      <AuthField
        control={control}
        name="companyName"
        label="회사명"
        autoComplete="organization"
        maxLength={companyNameMaxLength}
        placeholder="회사명을 입력해 주세요"
      />
      <AuthField
        control={control}
        name="name"
        label="내 이름"
        autoComplete="name"
        maxLength={nameMaxLength}
        placeholder="이름을 입력해 주세요"
      />
    </AuthForm>
  )
}

function InviteLinkForm({ name }: { name: string }) {
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(inviteLinkSchema.extend(profileSchema.shape)),
    defaultValues: { link: "", name },
  })
  return (
    <AuthForm
      submitLabel={isSubmitting ? "신청 중…" : "참여 신청"}
      disabled={isSubmitting}
      onSubmit={handleSubmit(async (values) => {
        const message = await joinWithInvite(values.link, values.name).catch(
          actionFallback(offline)
        )
        setError("link", { message })
      })}
    >
      <AuthField
        control={control}
        name="link"
        label="초대 링크"
        autoComplete="off"
        placeholder="받은 링크를 붙여 넣어 주세요"
      />
      <AuthField
        control={control}
        name="name"
        label="내 이름"
        autoComplete="name"
        maxLength={nameMaxLength}
        placeholder="이름을 입력해 주세요"
      />
    </AuthForm>
  )
}

function PersonalForm({ name }: { name: string }) {
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(personalSchema),
    defaultValues: { name, agreed: false },
  })
  return (
    <AuthForm
      submitLabel={isSubmitting ? "시작하는 중…" : "개인으로 시작"}
      disabled={isSubmitting}
      onSubmit={handleSubmit(async (values) => {
        const message = await createWorkspace("personal", values).catch(
          actionFallback(offline)
        )
        setError("name", { message })
      })}
    >
      <AuthField
        control={control}
        name="name"
        label="내 이름"
        autoComplete="name"
        maxLength={nameMaxLength}
        placeholder="이름을 입력해 주세요"
      />
      <Controller
        control={control}
        name="agreed"
        render={({ field, fieldState: { error } }) => (
          <Field data-invalid={!!error} className="gap-1.5">
            <div className="flex items-start gap-2">
              <Checkbox
                id="personal-agreed"
                checked={field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                inputRef={field.ref}
                aria-invalid={!!error}
                className="mt-1"
              />
              <FieldLabel
                htmlFor="personal-agreed"
                className="text-sm leading-6 font-normal break-keep"
              >
                이 Google 계정은 개인용으로만 씁니다. 회사에 참여하려면 다른
                Google 계정이 필요합니다.
              </FieldLabel>
            </div>
            <FieldError errors={[error]} />
          </Field>
        )}
      />
    </AuthForm>
  )
}
