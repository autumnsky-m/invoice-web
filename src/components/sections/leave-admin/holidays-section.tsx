"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Trash2 } from "lucide-react"
import { useId } from "react"
import { Controller, useForm } from "react-hook-form"

import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { formatDate } from "@/lib/format"
import type { CompanyHoliday } from "@/lib/leave/rpc"
import {
  deleteCompanyHoliday,
  saveCompanyHoliday,
} from "@/lib/leave-store/actions"
import { holidaySchema } from "@/lib/validations/leave"

import { useLeaveSave } from "@/components/sections/leave/use-leave-save"

export function HolidaysSection({ holidays }: { holidays: CompanyHoliday[] }) {
  const id = useId()
  const [busy, run] = useLeaveSave()
  const { control, handleSubmit, reset } = useForm({
    resolver: zodResolver(holidaySchema),
    defaultValues: { day: "", name: "" },
  })
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-xs sm:px-6">
      <h2 className="font-semibold">회사 휴일</h2>
      <p className="mt-1.5 text-sm leading-6 break-keep text-muted-foreground">
        창립기념일처럼 우리 회사만 쉬는 날입니다. 일정 화면에 표시하고 연차
        일수에서 뺍니다. 이미 등록한 휴가의 일수는 바뀌지 않습니다. 법정
        공휴일은 넣지 않아도 됩니다.
      </p>
      {holidays.length > 0 && (
        <ul className="mt-3 divide-y rounded-[10px] border">
          {holidays.map((holiday) => (
            <li
              key={holiday.id}
              className="flex items-center gap-3 py-1 pr-1 pl-3"
            >
              <span className="text-[13px] text-muted-foreground tabular-nums">
                {formatDate(holiday.day, "yyyy. MM. dd. (EEE)")}
              </span>
              <span className="min-w-0 flex-1 wrap-anywhere">
                {holiday.name}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`${holiday.name} 삭제`}
                disabled={busy}
                onClick={() =>
                  run(
                    () => deleteCompanyHoliday(holiday.id),
                    "회사 휴일을 삭제했습니다."
                  )
                }
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form
        noValidate
        className="mt-4 grid items-start gap-3 sm:grid-cols-[11rem_minmax(0,1fr)_auto]"
        onSubmit={handleSubmit((values) =>
          run(
            () => saveCompanyHoliday(values),
            "회사 휴일을 등록했습니다.",
            () => reset()
          )
        )}
      >
        <Controller
          control={control}
          name="day"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${id}-day`}>날짜</FieldLabel>
              <Input
                {...field}
                id={`${id}-day`}
                type="date"
                aria-invalid={fieldState.invalid}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${id}-name`}>이름</FieldLabel>
              <Input
                {...field}
                id={`${id}-name`}
                placeholder="예: 창립기념일"
                aria-invalid={fieldState.invalid}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Button type="submit" className="h-10 sm:mt-7" disabled={busy}>
          등록
        </Button>
      </form>
    </section>
  )
}
