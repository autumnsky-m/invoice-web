import { Eye, EyeOff } from "lucide-react"
import type { ReactNode, SubmitEventHandler } from "react"
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
} from "react-hook-form"
import { useBoolean, useIsClient } from "usehooks-ts"

import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export function AuthForm({
  submitLabel,
  disabled = false,
  onSubmit,
  onChange,
  children,
}: {
  submitLabel: string
  disabled?: boolean
  onSubmit: SubmitEventHandler<HTMLFormElement>
  onChange?: () => void
  children: ReactNode
}) {
  const isClient = useIsClient()
  return (
    <form method="post" noValidate onSubmit={onSubmit} onChange={onChange}>
      {/* 입력과 제출은 클라이언트에 이벤트가 연결된 후에만 허용합니다. */}
      <FieldSet disabled={!isClient || disabled} className="min-w-0 gap-4">
        {children}
        <Button
          type="submit"
          className="mt-1 h-12 w-full rounded-[10px] text-base font-semibold"
        >
          {submitLabel}
        </Button>
      </FieldSet>
    </form>
  )
}

export function AuthField<T extends FieldValues>({
  control,
  name,
  label,
  autoComplete,
  placeholder,
  revalidate,
  maxLength,
}: {
  control: Control<T>
  name: FieldPath<T>
  label: string
  autoComplete:
    | "email"
    | "name"
    | "organization"
    | "off"
    | "current-password"
    | "new-password"
  placeholder: string
  revalidate?: FieldPath<T>
  maxLength?: number
}) {
  const showPassword = useBoolean()
  const password = autoComplete.endsWith("-password")
  const id = `login-${name}`
  const type =
    password && !showPassword.value
      ? "password"
      : autoComplete === "email"
        ? "email"
        : "text"

  return (
    <Controller
      control={control}
      name={name}
      rules={{ deps: revalidate }}
      render={({ field, fieldState: { error } }) => (
        <Field data-invalid={!!error} className="min-w-0 gap-1.5">
          <FieldLabel htmlFor={id} className="font-semibold">
            {label}
          </FieldLabel>
          <div className="relative">
            {/* 미리보기 입력에는 HTML name을 부여하지 않아 기본 폼 데이터에서 제외합니다. */}
            <Input
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              id={id}
              type={type}
              autoComplete={autoComplete}
              placeholder={placeholder}
              maxLength={maxLength}
              required
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-error` : undefined}
              className={cn(
                "h-11 rounded-[10px] px-3.5 text-foreground md:text-[15px]",
                password && "pr-11"
              )}
            />
            {password && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-controls={id}
                aria-label={`${label} ${showPassword.value ? "숨기기" : "표시"}`}
                onClick={showPassword.toggle}
                className="absolute inset-y-0 right-0 size-11 text-muted-foreground hover:bg-transparent hover:text-primary"
              >
                {showPassword.value ? (
                  <EyeOff aria-hidden className="size-[18px]" />
                ) : (
                  <Eye aria-hidden className="size-[18px]" />
                )}
              </Button>
            )}
          </div>
          {error && <FieldError id={`${id}-error`} errors={[error]} />}
        </Field>
      )}
    />
  )
}
