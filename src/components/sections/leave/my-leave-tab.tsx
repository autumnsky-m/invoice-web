"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useId } from "react"
import { Controller, useForm } from "react-hook-form"

import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { formatDate } from "@/lib/format"
import {
  formatDays,
  leavePeriodLabel,
  leaveTimeLabel,
} from "@/lib/leave/labels"
import type { MyLeave } from "@/lib/leave/rpc"
import { saveMyHireDate } from "@/lib/leave-store/actions"
import { cn } from "@/lib/utils"
import { hireDateSchema } from "@/lib/validations/leave"

import { CancelLeaveButton } from "./cancel-leave-button"
import { LeaveStatus } from "./leave-status"
import { useLeaveSave } from "./use-leave-save"

const day = (value: string) => formatDate(value, "yyyy. MM. dd.")
const card = "rounded-2xl border bg-card p-5 shadow-xs sm:px-6"

function HireDate({ mine }: { mine: MyLeave }) {
  const id = useId()
  const [busy, run] = useLeaveSave()
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(hireDateSchema),
    defaultValues: { hireDate: "" },
  })
  if (mine.hireDate)
    return (
      <p className="text-[13px] break-keep text-muted-foreground tabular-nums">
        입사일 {day(mine.hireDate)} ·{" "}
        {mine.hireEnteredBy === "self" ? "본인 입력" : "관리자 확인"}. 고치려면
        대표·관리자에게 요청해 주세요.
      </p>
    )
  return (
    <form
      noValidate
      onSubmit={handleSubmit(({ hireDate }) => {
        const question = `입사일을 ${day(hireDate)}로 저장할까요? 저장한 뒤에는 대표·관리자만 고칠 수 있습니다.`
        if (window.confirm(question))
          run(
            () => saveMyHireDate(mine.memberId, hireDate),
            "입사일을 저장했습니다."
          )
      })}
    >
      <Controller
        control={control}
        name="hireDate"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid} className="gap-1.5">
            <FieldLabel htmlFor={id}>입사일</FieldLabel>
            <div className="flex max-w-xs gap-2">
              <Input
                {...field}
                id={id}
                type="date"
                aria-invalid={fieldState.invalid}
                className="h-10"
              />
              <Button type="submit" size="lg" disabled={busy}>
                저장
              </Button>
            </div>
            <p className="text-xs break-keep text-muted-foreground">
              저장한 뒤에는 대표·관리자만 고칠 수 있습니다.
            </p>
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
    </form>
  )
}

function Balance({ mine }: { mine: MyLeave }) {
  const { balance, settings } = mine
  const show = (days: number) => formatDays(days, settings.dailyHours)
  return (
    <section className={cn(card, "grid gap-4")}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">내 연차</h2>
        {balance && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {day(balance.startsOn)} – {day(balance.endsOn)}
          </span>
        )}
      </div>
      {balance ? (
        <dl className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
          {(
            [
              ["남음", balance.remaining],
              ["부여", balance.granted],
              ["사용", balance.used],
              ["승인 대기", balance.pending],
            ] as const
          ).map(([label, value], index) => (
            <div
              key={label}
              className={cn(
                "rounded-xl border bg-background px-2 py-3",
                index === 0 && "border-highlight bg-accent"
              )}
            >
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd
                className={cn(
                  "mt-1 font-semibold break-keep tabular-nums",
                  index === 0 && "text-lg text-primary"
                )}
              >
                {show(value)}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm break-keep text-muted-foreground">
          {mine.hireDate
            ? "입사일부터 연차를 계산합니다."
            : "입사일을 입력하면 남은 연차를 계산합니다."}
        </p>
      )}
      <HireDate mine={mine} />
    </section>
  )
}

export function MyLeaveTab({ mine }: { mine: MyLeave }) {
  return (
    <div className="grid gap-4">
      <Balance mine={mine} />
      <section className={card}>
        <h2 className="font-semibold">내 신청 내역</h2>
        {mine.requests.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            신청한 휴가가 없습니다.
          </p>
        ) : (
          <ul className="mt-2 divide-y">
            {mine.requests.map((item) => (
              <li
                key={item.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3.5"
              >
                <div className="min-w-0 space-y-1 break-keep">
                  <p className="flex flex-wrap items-center gap-2 font-medium tabular-nums">
                    {leavePeriodLabel(item)}
                    <LeaveStatus status={item.status} />
                  </p>
                  <p className="text-[13px] text-muted-foreground tabular-nums">
                    {leaveTimeLabel(item)} ·{" "}
                    {formatDays(
                      item.minutes / item.dayMinutes,
                      item.dayMinutes / 60
                    )}
                  </p>
                  {item.reason && (
                    <p className="text-[13px] wrap-anywhere text-muted-foreground">
                      {item.reason}
                    </p>
                  )}
                </div>
                {item.canCancel && <CancelLeaveButton leave={item} />}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
