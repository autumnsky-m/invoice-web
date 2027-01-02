"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useId, useState, useTransition } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { DateInput } from "@/components/sections/schedule/date-input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard"
import { actionFallback } from "@/lib/action-fallback"
import { halfLabels, saveMessages, unitLabels } from "@/lib/leave/labels"
import type { LeaveSaveResult } from "@/lib/leave/rpc"
import { requestLeave } from "@/lib/leave-store/actions"
import {
  LEAVE_UNITS,
  leaveRequestSchema,
  type LeaveRequestValues,
  type LeaveSettings,
} from "@/lib/validations/leave"

type Failure = Extract<LeaveSaveResult, { ok: false }>["reason"]
const failed = { ok: false, reason: "failed" } as const

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: [T, string][]
  onChange: (value: T) => void
}) {
  return (
    <ToggleGroup
      aria-label={label}
      spacing={1}
      value={[value]}
      onValueChange={([next]) => next && onChange(next as T)}
      className="w-full rounded-xl bg-muted p-1"
    >
      {options.map(([key, name]) => (
        <ToggleGroupItem
          key={key}
          value={key}
          className="h-9 flex-1 cursor-pointer px-1 text-[13px] text-muted-foreground aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:shadow-sm"
        >
          {name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function RequestDialog({
  settings,
  today,
  onClose,
}: {
  settings: LeaveSettings
  today: string
  onClose: () => void
}) {
  // 응답을 못 받고 다시 눌러도 한 번만 신청되도록 ID를 화면에서 만듭니다.
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const [failure, setFailure] = useState<Failure>()
  const [pending, startTransition] = useTransition()
  const id = useId()
  const form = useForm<LeaveRequestValues>({
    resolver: zodResolver(leaveRequestSchema),
    defaultValues: {
      unit: "day",
      startsOn: today,
      endsOn: today,
      half: "am",
      startsAt: "09:00",
      hours: "1",
      reason: "",
    },
  })
  const unit = useWatch({ control: form.control, name: "unit" })
  const dirty = form.formState.isDirty
  useUnsavedGuard(dirty)
  const units = LEAVE_UNITS.slice(
    0,
    LEAVE_UNITS.indexOf(settings.smallestUnit) + 1
  )

  function close() {
    if (pending) return
    if (dirty && !window.confirm("입력한 내용을 버릴까요?")) return
    onClose()
  }

  const submit = form.handleSubmit((values) => {
    if (values.unit === "hour" && Number(values.hours) > settings.dailyHours)
      return form.setError("hours", {
        message: `하루 근무시간인 ${settings.dailyHours}시간까지 입력해 주세요.`,
      })
    setFailure(undefined)
    startTransition(async () => {
      const result = await requestLeave(requestId, values).catch(
        actionFallback(failed)
      )
      if (!result.ok) {
        // 같은 ID로 다른 내용이 이미 저장됐으면 다음에는 새 신청으로 보냅니다.
        if (result.reason === "conflict") setRequestId(crypto.randomUUID())
        return setFailure(result.reason)
      }
      toast.success(
        result.status === "pending"
          ? "신청했습니다. 승인을 기다립니다."
          : "휴가를 등록했습니다."
      )
      onClose()
    })
  })

  function dateField(name: "startsOn" | "endsOn", label: string) {
    const inputId = `${id}-${name}`
    return (
      <Controller
        control={form.control}
        name={name}
        render={({ field, fieldState: { error } }) => (
          <Field data-invalid={!!error} className="min-w-0 gap-1.5">
            <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
            <DateInput
              id={inputId}
              value={field.value}
              invalid={!!error}
              onChange={(value) => {
                field.onChange(value)
                form.clearErrors(["startsOn", "endsOn"])
                // 시작을 뒤로 옮기면 마지막 날도 따라갑니다.
                if (name === "startsOn" && form.getValues("endsOn") < value)
                  form.setValue("endsOn", value, { shouldDirty: true })
              }}
            />
            <FieldError errors={[error]} />
          </Field>
        )}
      />
    )
  }

  function textField(
    name: "startsAt" | "hours",
    label: string,
    props: React.ComponentProps<typeof Input>
  ) {
    const inputId = `${id}-${name}`
    return (
      <Controller
        control={form.control}
        name={name}
        render={({ field, fieldState: { error } }) => (
          <Field data-invalid={!!error} className="min-w-0 gap-1.5">
            <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
            <Input
              {...field}
              {...props}
              id={inputId}
              aria-invalid={!!error}
              className="h-10 tabular-nums"
            />
            <FieldError errors={[error]} />
          </Field>
        )}
      />
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 overflow-y-auto rounded-2xl p-4 sm:max-w-md sm:p-6"
      >
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">
            휴가 신청
          </DialogTitle>
          <DialogDescription className="text-[13px] break-keep">
            {settings.approvalRequired
              ? "대표·관리자가 웹에서 승인하면 확정됩니다. 대표 본인의 신청은 바로 확정됩니다."
              : "저장하면 바로 확정됩니다."}
          </DialogDescription>
        </DialogHeader>
        <form
          id={id}
          noValidate
          onSubmit={submit}
          className="grid gap-3 [&_[data-slot=field-label]]:text-[13px] [&_[data-slot=field-label]]:font-semibold"
        >
          <Controller
            control={form.control}
            name="unit"
            render={({ field }) => (
              <Choice
                label="사용 단위"
                value={field.value}
                options={units.map((key) => [key, unitLabels[key]])}
                onChange={(value) => {
                  field.onChange(value)
                  form.clearErrors()
                }}
              />
            )}
          />
          {unit === "day" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {dateField("startsOn", "시작 날짜")}
              {dateField("endsOn", "마지막 날")}
            </div>
          ) : (
            dateField("startsOn", "날짜")
          )}
          {unit === "half" && (
            <Controller
              control={form.control}
              name="half"
              render={({ field }) => (
                <Choice
                  label="오전·오후"
                  value={field.value}
                  options={[
                    ["am", halfLabels.am],
                    ["pm", halfLabels.pm],
                  ]}
                  onChange={field.onChange}
                />
              )}
            />
          )}
          {(unit === "quarter" || unit === "hour") && (
            <div className="grid grid-cols-2 gap-3">
              {textField("startsAt", "시작 시각", { type: "time" })}
              {unit === "hour" &&
                textField("hours", "사용 시간", {
                  type: "number",
                  min: 1,
                  max: settings.dailyHours,
                  inputMode: "numeric",
                })}
            </div>
          )}
          <Controller
            control={form.control}
            name="reason"
            render={({ field, fieldState: { error } }) => (
              <Field data-invalid={!!error} className="gap-1.5">
                <FieldLabel htmlFor={`${id}-reason`}>사유 (선택)</FieldLabel>
                <Textarea
                  {...field}
                  id={`${id}-reason`}
                  aria-invalid={!!error}
                  className="max-h-32"
                />
                <p className="text-xs break-keep text-muted-foreground">
                  사유는 본인과 대표·관리자만 봅니다.
                </p>
                <FieldError errors={[error]} />
              </Field>
            )}
          />
        </form>
        {failure && (
          <p
            role="alert"
            className="rounded-xl bg-destructive/10 px-3 py-2.5 text-[13px] break-keep text-destructive"
          >
            {saveMessages[failure]}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" size="lg" onClick={close}>
            닫기
          </Button>
          <Button
            type="submit"
            size="lg"
            className="font-semibold"
            form={id}
            disabled={pending}
          >
            {pending ? "신청 중…" : "신청"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
