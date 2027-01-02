"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CalendarDays, Trash2 } from "lucide-react"
import { useId, useState, useTransition } from "react"
import { Controller, useForm, type FieldPath } from "react-hook-form"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import { useNotifications } from "@/components/providers/notification-provider"
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard"
import { actionFallback } from "@/lib/action-fallback"
import { deleteEvent, saveEvent } from "@/lib/schedule-store/actions"
import {
  kindDots,
  kindLabels,
  periodLabel,
  timeLabel,
} from "@/lib/schedule/labels"
import type {
  SaveEventResult,
  ScheduleEvent,
  ScheduleMember,
} from "@/lib/schedule/types"
import { cn } from "@/lib/utils"
import {
  EVENT_KINDS,
  eventSchema,
  type EventValues,
} from "@/lib/validations/schedule"

import { DateInput } from "./date-input"

type Failure = Extract<SaveEventResult, { ok: false }>["reason"]

const messages: Record<Failure, string> = {
  invalid: "입력한 내용을 다시 확인해 주세요.",
  conflict: "다른 사람이 먼저 고쳤습니다. 입력한 내용은 남아 있습니다.",
  not_found: "이미 삭제된 일정입니다. 입력한 내용은 남아 있습니다.",
  forbidden: "만든 사람과 대표·관리자만 고치거나 지울 수 있습니다.",
  failed: "처리하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.",
}
const failed = { ok: false, reason: "failed" } as const

function toValues(event: ScheduleEvent | null, day: string): EventValues {
  if (!event)
    return {
      kind: "meeting",
      title: "",
      startsOn: day,
      endsOn: day,
      startsAt: "",
      endsAt: "",
      place: "",
      memo: "",
      attendeeIds: [],
    }
  const { kind, title, startsOn, endsOn, place, memo } = event
  return {
    kind,
    title,
    startsOn,
    endsOn,
    startsAt: event.startsAt ?? "",
    endsAt: event.endsAt ?? "",
    place,
    memo,
    attendeeIds: event.attendees.map(({ id }) => id),
  }
}

function Details({ event }: { event: ScheduleEvent }) {
  const rows = [
    ["종류", kindLabels[event.kind]],
    ["기간", periodLabel(event)],
    ["시간", timeLabel(event)],
    ["장소", event.place],
    ["참석자", event.attendees.map(({ name }) => name).join(", ")],
    ["메모", event.memo],
  ]
  return (
    <dl className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-3 gap-y-4 rounded-xl border bg-background p-4">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="font-medium text-muted-foreground">{label}</dt>
          <dd className="wrap-anywhere whitespace-pre-wrap">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  )
}

export function EventDialog({
  id,
  day,
  initial,
  latest,
  preset,
  members,
  onClose,
}: {
  id: string
  day: string
  /** 창을 연 때의 일정. 새 일정이면 null */
  initial: ScheduleEvent | null
  /** 화면이 가장 최근에 읽은 같은 일정 */
  latest: ScheduleEvent | undefined
  preset?: Pick<EventValues, "kind" | "title" | "place">
  members: ScheduleMember[]
  onClose: () => void
}) {
  // 15초마다 다시 읽어도 저장 기준 버전은 창을 연 때의 것을 씁니다.
  // 그래야 남이 고친 내용을 모르고 덮어쓰지 않습니다.
  const notifications = useNotifications()
  const [base, setBase] = useState(initial)
  const [failure, setFailure] = useState<Failure>()
  const [confirming, setConfirming] = useState(false)
  const [pending, startTransition] = useTransition()
  const formId = useId()
  const form = useForm<EventValues>({
    resolver: zodResolver(eventSchema),
    defaultValues: { ...toValues(base, day), ...preset },
  })
  const dirty = form.formState.isDirty
  useUnsavedGuard(dirty)

  const readOnly = base !== null && !base.canEdit
  const options = [
    ...members,
    // 탈퇴한 참석자도 남기거나 뺄 수 있게 합니다.
    ...(base?.attendees ?? []).filter(
      (attendee) => !members.some(({ id }) => id === attendee.id)
    ),
  ]

  function close() {
    if (pending) return
    if (dirty && !window.confirm("입력한 내용을 버릴까요?")) return
    onClose()
  }

  function run(work: () => Promise<SaveEventResult>, done: string) {
    setFailure(undefined)
    startTransition(async () => {
      const result = await work().catch(actionFallback(failed))
      if (!result.ok) return setFailure(result.reason)
      notifications?.refresh()
      toast.success(done)
      onClose()
    })
  }

  const submit = form.handleSubmit((values) =>
    run(
      () => saveEvent(id, values, base?.revision ?? 0),
      "일정을 저장했습니다."
    )
  )

  function reload() {
    if (!latest) return
    setBase(latest)
    form.reset(toValues(latest, day))
    setFailure(undefined)
  }

  function field(
    name: FieldPath<EventValues>,
    label: string,
    options: { type?: string; multiline?: boolean; autoFocus?: boolean } = {}
  ) {
    const inputId = `${formId}-${name}`
    return (
      <Controller
        control={form.control}
        name={name}
        render={({ field, fieldState: { error } }) => {
          const props = {
            ...field,
            value: field.value as string,
            id: inputId,
            "aria-invalid": !!error,
            autoFocus: options.autoFocus,
          }
          return (
            <Field data-invalid={!!error} className="min-w-0 gap-1.5">
              <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
              {options.multiline ? (
                <Textarea
                  {...props}
                  className="max-h-40 border-input/50"
                  placeholder="일정에 대한 메모를 남겨 주세요"
                />
              ) : (
                <Input
                  {...props}
                  type={options.type}
                  placeholder={
                    name === "title"
                      ? "일정 제목을 입력하세요"
                      : name === "place"
                        ? "장소를 입력하세요"
                        : undefined
                  }
                  className="h-10 border-input/50 px-2.5 tabular-nums sm:px-3"
                />
              )}
              <FieldError errors={[error]} />
            </Field>
          )
        }}
      />
    )
  }

  function dateField(name: "startsOn" | "endsOn", label: string) {
    const inputId = `${formId}-${name}`
    return (
      <Controller
        control={form.control}
        name={name}
        render={({ field, fieldState: { error } }) => (
          // 좁은 화면에서는 날짜와 요일이 잘리지 않게 한 줄씩 둡니다.
          <Field
            data-invalid={!!error}
            className="col-span-2 min-w-0 gap-1.5 max-sm:grid max-sm:grid-cols-[4.5rem_minmax(0,1fr)] max-sm:items-center sm:col-span-1 [&_[data-slot=field-error]]:col-span-full"
          >
            <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
            <DateInput
              id={inputId}
              value={field.value}
              invalid={!!error}
              onChange={(value) => {
                field.onChange(value)
                form.clearErrors(["startsOn", "endsOn"])
                // 시작을 뒤로 옮기면 종료도 따라갑니다.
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

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 shadow-xl sm:max-w-[34rem]"
      >
        <div className="min-h-0 overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="mb-4 flex-row items-center gap-3 sm:mb-5">
            <CalendarDays
              aria-hidden
              className="hidden size-11 shrink-0 rounded-xl bg-accent p-2.5 text-primary sm:block"
            />
            <div className="min-w-0 space-y-1">
              <DialogTitle className="text-xl leading-snug font-bold tracking-tight wrap-anywhere">
                {readOnly ? base.title : base ? "일정 수정" : "새 일정"}
              </DialogTitle>
              <DialogDescription className="text-[13px] wrap-anywhere break-keep">
                {base
                  ? `만든 사람 ${base.createdBy}`
                  : "저장하면 같은 공간의 구성원 모두에게 보입니다."}
              </DialogDescription>
            </div>
          </DialogHeader>

          {readOnly ? (
            <Details event={base} />
          ) : (
            <form
              id={formId}
              onSubmit={(event) => {
                // 견적 폼 안에서 연 팝업의 제출이 견적 저장으로 이어지지 않게 한다.
                event.stopPropagation()
                void submit(event)
              }}
              noValidate
              className="grid grid-cols-1 gap-3 sm:gap-4 [&_[data-slot=field-label]]:text-[13px] [&_[data-slot=field-label]]:font-semibold"
            >
              <Controller
                control={form.control}
                name="kind"
                render={({ field }) => (
                  <ToggleGroup
                    aria-label="종류"
                    spacing={1}
                    value={[field.value]}
                    onValueChange={([value]) => value && field.onChange(value)}
                    className="w-full rounded-xl bg-muted p-1"
                  >
                    {EVENT_KINDS.map((kind) => (
                      <ToggleGroupItem
                        key={kind}
                        value={kind}
                        className="h-8 flex-1 cursor-pointer gap-1.5 px-1 text-[13px] text-muted-foreground aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:shadow-sm sm:h-9 sm:text-sm"
                      >
                        <span
                          aria-hidden
                          className={cn("size-2 rounded-full", kindDots[kind])}
                        />
                        {kindLabels[kind]}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                )}
              />
              {field("title", "제목", { autoFocus: !base })}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {dateField("startsOn", "시작 날짜")}
                {dateField("endsOn", "종료 날짜")}
                {field("startsAt", "시작 시각 (선택)", { type: "time" })}
                {field("endsAt", "끝 시각 (선택)", { type: "time" })}
              </div>
              {field("place", "장소")}
              <Controller
                control={form.control}
                name="attendeeIds"
                render={({ field }) => (
                  <fieldset className="grid min-w-0 gap-1.5">
                    <legend className="mb-1.5 text-[13px] font-semibold">
                      참석자
                      {field.value.length > 0 && (
                        <span className="text-primary">{` ${field.value.length}명`}</span>
                      )}
                    </legend>
                    <div className="grid max-h-36 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-4">
                      {options.map((member) => (
                        <label
                          key={member.id}
                          className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-[13px] hover:bg-muted has-data-checked:border-highlight has-data-checked:bg-accent has-data-checked:text-accent-foreground sm:min-h-10"
                        >
                          <Checkbox
                            checked={field.value.includes(member.id)}
                            onCheckedChange={(checked) =>
                              field.onChange(
                                checked
                                  ? [...field.value, member.id]
                                  : field.value.filter((id) => id !== member.id)
                              )
                            }
                          />
                          <span className="min-w-0 truncate">
                            {member.name}
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
              />
              {field("memo", "메모", { multiline: true })}
            </form>
          )}
        </div>

        {failure && (
          <div
            role="alert"
            className="flex shrink-0 flex-wrap items-center justify-between gap-2 bg-destructive/10 px-4 py-3 text-destructive sm:px-6"
          >
            <span className="break-keep">
              {messages[failure]}
              {failure === "conflict" &&
                !latest &&
                " 창을 닫고 일정이 옮겨진 달에서 다시 열어 주세요."}
            </span>
            {failure === "conflict" && latest && (
              <Button type="button" variant="outline" onClick={reload}>
                최신 내용 불러오기
              </Button>
            )}
          </div>
        )}

        <DialogFooter className="mx-0 mb-0 shrink-0 flex-row items-center justify-between gap-1 bg-background px-4 py-3 sm:justify-between sm:px-6 sm:py-4">
          {base?.canEdit ? (
            <Button
              type="button"
              variant="destructive"
              size="lg"
              className="px-3"
              disabled={pending}
              onClick={() => setConfirming(true)}
            >
              <Trash2 aria-hidden />
              삭제
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="lg" onClick={close}>
              {readOnly ? "닫기" : "취소"}
            </Button>
            {!readOnly && (
              <Button
                type="submit"
                size="lg"
                className="font-semibold sm:min-w-22"
                form={formId}
                disabled={pending}
              >
                {pending ? "저장 중…" : "저장"}
              </Button>
            )}
          </div>
        </DialogFooter>

        <AlertDialog open={confirming} onOpenChange={setConfirming}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>이 일정을 삭제할까요?</AlertDialogTitle>
              <AlertDialogDescription className="wrap-anywhere">
                “{base?.title}” 일정은 휴지통으로 가지 않고 바로 지워지며,
                되돌릴 수 없습니다.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>취소</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => {
                  setConfirming(false)
                  if (base)
                    run(
                      () => deleteEvent(id, base.revision),
                      "일정을 삭제했습니다."
                    )
                }}
              >
                삭제
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  )
}
