"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Trash2 } from "lucide-react"
import { useId, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import type { z } from "zod"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { formatDate } from "@/lib/format"
import { formatDays } from "@/lib/leave/labels"
import type { LeaveEmployee } from "@/lib/leave/rpc"
import {
  addLeaveAdjustment,
  deleteLeaveAdjustment,
  saveHireDate,
  saveLeaveTotal,
} from "@/lib/leave-store/actions"
import {
  adjustmentSchema,
  hireDateSchema,
  leaveTotalSchema,
  type LeaveSettings,
} from "@/lib/validations/leave"

import { useLeaveSave } from "@/components/sections/leave/use-leave-save"

function HireDateForm({ member }: { member: LeaveEmployee }) {
  const id = useId()
  const [busy, run] = useLeaveSave()
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(hireDateSchema),
    values: { hireDate: member.hireDate ?? "" },
    resetOptions: { keepDirtyValues: true },
  })
  return (
    <form
      noValidate
      className="grid gap-2"
      onSubmit={handleSubmit(({ hireDate }) =>
        run(() => saveHireDate(member.id, hireDate), "입사일을 저장했습니다.")
      )}
    >
      <Controller
        control={control}
        name="hireDate"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={id}>입사일</FieldLabel>
            <div className="flex gap-2">
              <Input
                {...field}
                id={id}
                type="date"
                min="1950-01-01"
                aria-invalid={fieldState.invalid}
              />
              <Button type="submit" className="h-10" disabled={busy}>
                저장
              </Button>
              {member.hireDate && (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-10"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => saveHireDate(member.id, null),
                      "입사일을 지웠습니다."
                    )
                  }
                >
                  지우기
                </Button>
              )}
            </div>
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
      {member.hireEnteredBy === "self" && (
        <p className="text-xs leading-5 break-keep text-muted-foreground">
          본인이 입력한 날짜입니다. 저장하면 관리자 확정이 되어 본인은 바꿀 수
          없습니다.
        </p>
      )}
    </form>
  )
}

function TotalForm({ member, year }: { member: LeaveEmployee; year: number }) {
  const id = useId()
  const [busy, run] = useLeaveSave()
  const { control, handleSubmit } = useForm<
    z.input<typeof leaveTotalSchema>,
    unknown,
    z.output<typeof leaveTotalSchema>
  >({
    resolver: zodResolver(leaveTotalSchema),
    values: { days: member.total === null ? "" : String(member.total) },
    resetOptions: { keepDirtyValues: true },
  })
  return (
    <form
      noValidate
      onSubmit={handleSubmit(({ days }) =>
        run(
          () => saveLeaveTotal(member.id, year, days),
          `${year}년 총 일수를 저장했습니다.`
        )
      )}
    >
      <Controller
        control={control}
        name="days"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={id}>{year}년 총 일수</FieldLabel>
            <div className="flex gap-2">
              <Input
                {...field}
                id={id}
                inputMode="decimal"
                placeholder="예: 15"
                aria-invalid={fieldState.invalid}
              />
              <Button type="submit" className="h-10" disabled={busy}>
                저장
              </Button>
            </div>
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
    </form>
  )
}

function Adjustments({
  member,
  balance,
  settings,
  defaultDate,
}: {
  member: LeaveEmployee
  balance: NonNullable<LeaveEmployee["balance"]>
  settings: LeaveSettings
  defaultDate: string
}) {
  const id = useId()
  const [busy, run] = useLeaveSave()
  // 응답을 못 받고 다시 눌러도 한 번만 더해지도록 저장할 때까지 같은 ID를 씁니다.
  const [entry, setEntry] = useState(() => crypto.randomUUID())
  const [date, setDate] = useState(defaultDate)
  const { control, handleSubmit, reset } = useForm<
    z.input<typeof adjustmentSchema>,
    unknown,
    z.output<typeof adjustmentSchema>
  >({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: { days: "", memo: "" },
  })
  // 보고 있는 기간의 날짜만 받아, 더한 항목이 아래 목록에 보이게 합니다.
  const { startsOn, endsOn } = balance
  return (
    <div className="grid gap-3">
      <h3 className="font-medium">추가·차감</h3>
      {member.adjustments.length > 0 && (
        <ul className="divide-y rounded-[10px] border">
          {member.adjustments.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-2 py-1 pr-1 pl-3"
            >
              <span className="min-w-0 flex-1 wrap-anywhere">
                <span className="font-medium tabular-nums">
                  {item.days > 0 ? "+" : ""}
                  {formatDays(item.days, settings.dailyHours)}
                </span>
                <span className="ml-2 text-xs text-muted-foreground">
                  {formatDate(item.appliesOn, "yyyy. MM. dd.")} {item.memo}
                </span>
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`${formatDate(item.appliesOn)} ${item.days}일 삭제`}
                disabled={busy}
                onClick={() =>
                  run(() => deleteLeaveAdjustment(item.id), "삭제했습니다.")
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
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={handleSubmit(({ days, memo }) =>
          run(
            async () => {
              const result = await addLeaveAdjustment(
                entry,
                member.id,
                date,
                days,
                memo
              )
              // 앞선 요청이 저장된 상태라, 고친 값은 새 항목으로 보냅니다.
              if (!result.ok && result.reason === "conflict")
                setEntry(crypto.randomUUID())
              return result
            },
            "저장했습니다.",
            () => {
              setEntry(crypto.randomUUID())
              reset()
            }
          )
        )}
      >
        <Controller
          control={control}
          name="days"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${id}-days`}>일수 (차감은 -)</FieldLabel>
              <Input
                {...field}
                id={`${id}-days`}
                inputMode="decimal"
                placeholder="예: 1 또는 -0.5"
                aria-invalid={fieldState.invalid}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Field>
          <FieldLabel htmlFor={`${id}-date`}>적용일</FieldLabel>
          <Input
            id={`${id}-date`}
            type="date"
            required
            min={startsOn}
            max={endsOn}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <Controller
          control={control}
          name="memo"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid} className="sm:col-span-2">
              <FieldLabel htmlFor={`${id}-memo`}>메모 (선택)</FieldLabel>
              <Input
                {...field}
                id={`${id}-memo`}
                aria-invalid={fieldState.invalid}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Button
          type="submit"
          variant="outline"
          className="sm:col-span-2"
          disabled={busy || date < startsOn || date > endsOn}
        >
          더하기·빼기 저장
        </Button>
      </form>
    </div>
  )
}

export function EmployeeDialog({
  member,
  settings,
  year,
  today,
  onClose,
}: {
  member: LeaveEmployee
  settings: LeaveSettings
  year: number
  today: string
  onClose: () => void
}) {
  const { balance } = member
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto rounded-2xl p-5 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{member.name}</DialogTitle>
          <DialogDescription>
            {balance
              ? `${formatDate(balance.startsOn, "yyyy. MM. dd.")} ~ ${formatDate(balance.endsOn, "yyyy. MM. dd.")} 기간`
              : member.hireDate
                ? "입사일부터 일수를 계산합니다."
                : "입사일을 넣으면 일수를 계산합니다."}
          </DialogDescription>
        </DialogHeader>
        <HireDateForm member={member} />
        {settings.calcMode === "manual" && (
          <TotalForm member={member} year={year} />
        )}
        {balance && (
          <Adjustments
            key={balance.startsOn}
            member={member}
            balance={balance}
            settings={settings}
            defaultDate={
              today >= balance.startsOn && today <= balance.endsOn
                ? today
                : balance.startsOn
            }
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
