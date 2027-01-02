import { CalendarDays, SlidersHorizontal } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import {
  Controller,
  useFormContext,
  type FieldError as FormError,
} from "react-hook-form"

import { NumberInput } from "@/components/common/number-input"
import { AddToSchedule } from "./add-to-schedule"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { percentFormat } from "@/lib/format"
import { overviewTextError } from "@/lib/quote/check"
import { quoteLabels } from "@/lib/quote/labels"
import { numericError } from "@/lib/quote/numbers"
import { cn } from "@/lib/utils"

import type { QuoteFormValues } from "./quote-editor"

export const overviewLabels = {
  ...quoteLabels.editor,
  title: quoteLabels.title,
  clientName: quoteLabels.clientName,
  venue: quoteLabels.venue,
  paymentTerms: quoteLabels.paymentTerms,
}

const placeholders = {
  title: "행사명을 입력하세요",
  clientName: "광고주명",
  eventPeriod: "예: 2027. 1. 16. ~ 1. 17.",
  venue: "행사 장소",
  paymentTerms: "예: 행사 종료 후 14일 이내",
  issueDate: undefined,
  notice: "고객에게 전달할 안내 문구",
}

type TextName = keyof typeof placeholders
type NumberName = "validDays" | "managementRate" | "profitRate" | "roundingUnit"
type FieldName = TextName | NumberName

export const overviewNames = [
  "title",
  "clientName",
  "eventPeriod",
  "venue",
  "paymentTerms",
  "issueDate",
  "validDays",
  "notice",
  "managementRate",
  "profitRate",
  "roundingUnit",
] as const satisfies readonly FieldName[]

const inputClass = "border-input/60 enabled:hover:border-ring"

function OverviewField({
  name,
  required,
  error,
  children,
}: {
  name: FieldName
  required: boolean
  error?: FormError
  children: React.ReactNode
}) {
  return (
    <Field
      data-invalid={!!error}
      className="min-w-0 gap-1.5 @lg:grid @lg:grid-cols-[var(--label-width)_minmax(0,1fr)] @lg:items-center @lg:gap-x-2"
    >
      <FieldLabel
        htmlFor={name}
        className={cn(
          "gap-1 tracking-tight @lg:text-[13px]",
          name === "notice" && "@lg:self-start @lg:pt-2.5"
        )}
      >
        {overviewLabels[name]}
        {required && (
          <span aria-hidden className="font-semibold text-primary">
            *
          </span>
        )}
      </FieldLabel>
      {children}
      {error && (
        <FieldError
          className="@lg:col-start-2"
          id={`${name}-error`}
          errors={[error]}
        />
      )}
    </Field>
  )
}

function TextControl({ name }: { name: TextName }) {
  const { control, trigger } = useFormContext<QuoteFormValues>()
  const required =
    name === "title" || name === "clientName" || name === "issueDate"
  return (
    <Controller
      name={name}
      control={control}
      rules={{
        validate: (value) =>
          required ? overviewTextError(name, value) : undefined,
      }}
      render={({ field, fieldState: { error } }) => {
        // 복구한 날짜가 달력에 없더라도 원문을 보고 직접 고칠 수 있게 합니다.
        const showCalendar =
          name === "issueDate" &&
          (!field.value || !overviewTextError("issueDate", field.value))
        const props = {
          ...field,
          id: name,
          onChange: (
            event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
          ) => {
            field.onChange(event)
            if (error) void trigger(name)
          },
          placeholder: placeholders[name],
          "aria-required": required,
          "aria-invalid": !!error,
          "aria-describedby": error ? `${name}-error` : undefined,
        }
        return (
          <OverviewField name={name} required={required} error={error}>
            {name === "notice" ? (
              <Textarea
                {...props}
                rows={2}
                className={cn(
                  inputClass,
                  "min-h-16 resize-y bg-card px-3 leading-6 focus-visible:ring-1 focus-visible:ring-ring"
                )}
              />
            ) : (
              <Input
                {...props}
                type={showCalendar ? "date" : "text"}
                className={cn(inputClass, "@max-xl:px-2")}
              />
            )}
          </OverviewField>
        )
      }}
    />
  )
}

function NumberControl({ name }: { name: NumberName }) {
  const { control, trigger } = useFormContext<QuoteFormValues>()
  const suffix =
    name === "validDays" ? "일" : name === "roundingUnit" ? "원" : undefined
  return (
    <Controller
      name={name}
      control={control}
      rules={{ validate: (value) => numericError(name, value) }}
      render={({ field, fieldState: { error } }) => (
        <OverviewField name={name} required error={error}>
          <NumberInput
            id={name}
            name={name}
            ref={field.ref}
            value={field.value}
            onValueChange={(value) => {
              field.onChange(value)
              if (error) void trigger(name)
            }}
            onBlur={field.onBlur}
            suffix={suffix}
            format={suffix ? undefined : percentFormat}
            className={inputClass}
            aria-required
            aria-invalid={!!error}
            aria-describedby={error ? `${name}-error` : undefined}
          />
        </OverviewField>
      )}
    />
  )
}

export function OverviewFields({
  aliasInput,
}: {
  aliasInput: React.ReactNode
}) {
  const pair =
    "@container grid items-start gap-3 @sm:grid-cols-2 @min-[66rem]:gap-x-[18px]"
  return (
    <>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
        <h2 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-primary">
            <CalendarDays className="size-4.5" aria-hidden />
          </span>
          행사 개요
        </h2>
        <AddToSchedule />
        <span className="text-xs text-muted-foreground">
          <span className="font-semibold text-primary">*</span> 필수 입력
        </span>
      </div>

      {aliasInput}
      <div className={pair}>
        <TextControl name="title" />
        <TextControl name="clientName" />
      </div>
      <div className={pair}>
        <TextControl name="eventPeriod" />
        <TextControl name="venue" />
      </div>
      <TextControl name="paymentTerms" />
      <div className={pair}>
        <TextControl name="issueDate" />
        <NumberControl name="validDays" />
      </div>
      <TextControl name="notice" />
    </>
  )
}

export function OverviewFooter({ onClose }: { onClose: () => void }) {
  const { getValues, setValue, clearErrors, trigger } =
    useFormContext<QuoteFormValues>()
  // 이 패널을 연 후 바뀐 품목과 안은 취소하더라도 그대로 둡니다.
  const [snapshot] = useState(() => getValues(overviewNames))

  function cancel() {
    overviewNames.forEach((name, index) => {
      setValue(name, snapshot[index], { shouldDirty: true })
    })
    clearErrors(overviewNames)
    onClose()
  }

  async function save() {
    if (!(await trigger(overviewNames, { shouldFocus: true }))) return
    // 견적 전체의 변경 표시는 상단 임시저장 또는 발행에 성공할 때 해제합니다.
    onClose()
    toast.success(
      "행사 개요를 적용했습니다. 견적 전체는 상단에서 임시저장해 주세요."
    )
  }

  return (
    <div className="grid min-w-0 gap-4 border-t bg-background px-5 py-4 @min-[56rem]:order-last @min-[56rem]:col-span-full @min-[56rem]:grid-cols-[auto_minmax(0,1fr)_auto] @min-[56rem]:items-start @min-[56rem]:gap-7 @min-[56rem]:px-[22px]">
      <div className="flex items-center gap-x-2 gap-y-0.5 @min-[56rem]:grid @min-[56rem]:grid-cols-[auto_auto]">
        <SlidersHorizontal aria-hidden className="size-4 text-primary" />
        <h3 className="font-semibold">계산 조건</h3>
        <span className="col-start-2 text-xs text-muted-foreground">
          모든 안에 적용
        </span>
      </div>
      <div className="@container grid min-w-0 items-start gap-3 [--label-width:auto] @sm:grid-cols-3 @min-[56rem]:grid-cols-[1fr_1fr_1.12fr] @min-[56rem]:gap-6 @min-[56rem]:border-l @min-[56rem]:pl-6">
        <NumberControl name="managementRate" />
        <NumberControl name="profitRate" />
        <NumberControl name="roundingUnit" />
      </div>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          size="lg"
          variant="outline"
          aria-label="행사 개요 취소"
          onClick={cancel}
        >
          취소
        </Button>
        <Button
          type="button"
          size="lg"
          aria-label="행사 개요 적용"
          onClick={save}
        >
          적용
        </Button>
      </div>
    </div>
  )
}
