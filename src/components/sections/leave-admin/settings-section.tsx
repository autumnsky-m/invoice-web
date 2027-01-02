"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useId } from "react"
import { Controller, useForm } from "react-hook-form"

import { Choice } from "@/components/sections/minutes-editor/list-controls"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard"
import { calcModeLabels, smallestUnitLabels } from "@/lib/leave/labels"
import { saveLeaveSettings } from "@/lib/leave-store/actions"
import {
  CALC_MODES,
  leaveSettingsSchema,
  type LeaveSettings,
} from "@/lib/validations/leave"

import { useLeaveSave } from "@/components/sections/leave/use-leave-save"

const approvalChoices = [
  {
    value: "required",
    title: "승인 필요",
    text: "직원이 신청하면 대표·관리자가 승인해야 확정됩니다.",
  },
  { value: "none", title: "승인 없음", text: "등록하면 바로 확정됩니다." },
]
const calcTexts = {
  manual: "해마다 사람별 총 일수를 넣습니다.",
  hire_date:
    "입사일부터 1년씩 근로기준법 일수를 계산합니다. 출근율 80%는 확인하지 않으니 필요하면 직원별로 조정해 주세요.",
}
const hourChoices = Object.fromEntries(
  Array.from({ length: 8 }, (_, i) => [String(i + 1), `${i + 1}시간`])
)

function Choices({
  legend,
  value,
  choices,
  onChange,
}: {
  legend: string
  value: string
  choices: { value: string; title: string; text: string }[]
  onChange: (value: string) => void
}) {
  const id = useId()
  return (
    <FieldSet>
      <FieldLegend variant="label">{legend}</FieldLegend>
      <RadioGroup
        aria-label={legend}
        value={value}
        onValueChange={(next) => onChange(String(next))}
        className="sm:grid-cols-2"
      >
        {choices.map((choice) => (
          <FieldLabel key={choice.value} htmlFor={`${id}-${choice.value}`}>
            <Field orientation="horizontal">
              <RadioGroupItem
                id={`${id}-${choice.value}`}
                value={choice.value}
              />
              <FieldContent>
                <FieldTitle>{choice.title}</FieldTitle>
                <FieldDescription className="break-keep">
                  {choice.text}
                </FieldDescription>
              </FieldContent>
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
    </FieldSet>
  )
}

export function LeaveSettingsSection({
  settings,
}: {
  settings: LeaveSettings
}) {
  const [busy, run] = useLeaveSave()
  const { control, handleSubmit, formState } = useForm<LeaveSettings>({
    resolver: zodResolver(leaveSettingsSchema),
    values: settings,
  })
  useUnsavedGuard(formState.isDirty)
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-xs sm:px-6">
      <h2 className="font-semibold">연차 설정</h2>
      <form
        className="mt-4 grid gap-5"
        onSubmit={handleSubmit((values) =>
          run(() => saveLeaveSettings(values), "연차 설정을 저장했습니다.")
        )}
      >
        <Controller
          control={control}
          name="approvalRequired"
          render={({ field }) => (
            <Choices
              legend="승인"
              value={field.value ? "required" : "none"}
              choices={approvalChoices}
              onChange={(value) => field.onChange(value === "required")}
            />
          )}
        />
        <Controller
          control={control}
          name="calcMode"
          render={({ field }) => (
            <Choices
              legend="일수 계산"
              value={field.value}
              choices={CALC_MODES.map((mode) => ({
                value: mode,
                title: calcModeLabels[mode],
                text: calcTexts[mode],
              }))}
              onChange={field.onChange}
            />
          )}
        />
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Controller
            control={control}
            name="smallestUnit"
            render={({ field }) => (
              <div className="grid content-start gap-2">
                <span className="text-sm font-medium">가장 작은 사용 단위</span>
                <Choice
                  label="가장 작은 사용 단위"
                  className="min-w-40"
                  value={field.value}
                  options={smallestUnitLabels}
                  onChange={field.onChange}
                />
              </div>
            )}
          />
          <Controller
            control={control}
            name="dailyHours"
            render={({ field }) => (
              <div className="grid content-start gap-2">
                <span className="text-sm font-medium">하루 근무시간</span>
                <Choice
                  label="하루 근무시간"
                  className="min-w-40"
                  value={String(field.value)}
                  options={hourChoices}
                  onChange={(value) => field.onChange(Number(value))}
                />
                <span className="text-xs text-muted-foreground">
                  반차는 절반, 반반차는 4분의 1입니다.
                </span>
              </div>
            )}
          />
        </div>
        <Button
          type="submit"
          size="lg"
          className="justify-self-start max-sm:justify-self-stretch"
          disabled={busy || !formState.isDirty}
        >
          설정 저장
        </Button>
      </form>
    </section>
  )
}
