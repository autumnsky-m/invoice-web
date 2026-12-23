import { Pencil, RotateCcw, ChevronDown } from "lucide-react"
import { useRef, useState } from "react"
import { useFormContext, useWatch } from "react-hook-form"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useQuoteChange } from "@/hooks/use-quote-history"
import { formatNumber } from "@/lib/format"
import { quoteLabels } from "@/lib/quote/labels"
import { numericError } from "@/lib/quote/numbers"
import { cn } from "@/lib/utils"
import type { QuoteFormValues } from "@/lib/quote/types"

const labels = quoteLabels.editor
type AmountProps = {
  path: `plans.${number}.items.${number}`
  row: string
  amount: number | null
  automatic: number | null
  disabled: boolean
}

export function ItemAmount({
  path,
  row,
  amount,
  automatic,
  disabled,
}: AmountProps) {
  const record = useQuoteChange()
  const { control, setValue } = useFormContext<QuoteFormValues>()
  // 기존 견적에 없는 선택 필드는 값을 확정한 경우에만 폼에 추가합니다.
  const name = `${path}.manualAmount` as const
  const [value, excluded] = useWatch({
    control,
    name: [name, `${path}.excluded`] as const,
  })
  function apply(value: number | null) {
    record(value === null ? labels.restoreAmount : "금액 직접 입력", () =>
      setValue(name, value, { shouldDirty: true, shouldTouch: true })
    )
  }
  const [draft, setDraft] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const manual = value != null
  const error = numericError("manualAmount", value ?? null)
  const display = value ?? amount
  const errorId = name + "-error"

  function finish(cancel = false, focus = false) {
    if (
      !cancel &&
      draft !== null &&
      draft !== "" &&
      Number.isFinite(Number(draft))
    ) {
      apply(Number(draft))
    }
    setDraft(null)
    if (focus) requestAnimationFrame(() => trigger.current?.focus())
  }

  if (excluded && !error)
    return (
      <span className="rounded-md bg-secondary px-2 py-1 text-xs font-medium text-muted-foreground">
        {quoteLabels.excluded}
      </span>
    )
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col items-end gap-0.5 py-1 @max-2xl:w-52",
        !error &&
          "@max-2xl:flex-row-reverse @max-2xl:items-center @max-2xl:gap-2"
      )}
    >
      {draft !== null && !disabled ? (
        <Input
          autoFocus
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          onFocus={(event) => event.currentTarget.select()}
          aria-label={row + " 금액 입력"}
          className="h-9 px-1.5 text-right font-semibold tabular-nums @max-2xl:h-11"
          inputMode="numeric"
          placeholder={display === null ? "금액" : formatNumber(display)}
          value={draft}
          onChange={(event) => {
            const raw = event.target.value.trim()
            if (raw.includes(",") && !/^\d{1,3}(,\d{3})+$/.test(raw)) return
            const next = raw.replaceAll(",", "")
            if (/^-?\d*\.?\d*$/.test(next)) setDraft(next)
          }}
          onBlur={() => finish()}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === "Escape") {
              event.preventDefault()
              event.stopPropagation()
              finish(event.key === "Escape", true)
            }
          }}
        />
      ) : (
        <button
          type="button"
          ref={trigger}
          id={name}
          aria-label={
            row +
            " 금액 " +
            (display === null ? "미입력" : formatNumber(display) + "원") +
            (disabled ? "" : " 수정")
          }
          aria-describedby={error ? errorId : undefined}
          title={disabled ? undefined : "금액 직접 입력"}
          disabled={disabled}
          onClick={() => setDraft("")}
          className="group/amount flex min-h-8 w-full items-center justify-end gap-1 rounded-md pl-0.5 text-right font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring enabled:cursor-pointer enabled:hover:bg-accent/60 @max-2xl:min-h-11"
        >
          {!disabled && (
            <Pencil
              className="size-3 shrink-0 text-primary opacity-0 group-hover/row:opacity-100 group-focus-visible/amount:opacity-100 @max-2xl:opacity-100 [@media(hover:none)]:opacity-100"
              aria-hidden
            />
          )}
          <span className="min-w-0 wrap-anywhere whitespace-normal">
            {display === null ? (
              <span className="font-normal text-muted-foreground">–</span>
            ) : (
              formatNumber(display)
            )}
          </span>
        </button>
      )}
      {error && (
        <span
          role="alert"
          id={errorId}
          className="text-xs font-normal break-keep whitespace-normal text-destructive"
        >
          {error}
        </span>
      )}
      {manual &&
        (disabled ? (
          <span className="text-xs text-primary">{labels.manualAmount}</span>
        ) : (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
              aria-label={row + " 직접 입력 금액 정보"}
              className="relative inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded bg-accent px-1.5 py-0.5 text-xs font-medium text-primary hover:bg-primary/15 @max-2xl:after:absolute @max-2xl:after:inset-x-0 @max-2xl:after:-inset-y-3"
            >
              {labels.manualAmount}
              <ChevronDown aria-hidden className="size-3" />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-60 gap-3 p-4">
              <PopoverTitle className="flex items-baseline justify-between gap-2">
                <span className="shrink-0 text-muted-foreground">
                  자동 계산액
                </span>
                <span className="text-right font-semibold wrap-anywhere tabular-nums">
                  {automatic === null ? "–" : formatNumber(automatic) + "원"}
                </span>
              </PopoverTitle>
              <p className="text-xs leading-5 break-keep text-muted-foreground">
                수량·일수·단가를 바꿔도 직접 입력한 금액은 유지됩니다.
              </p>
              <Button
                type="button"
                variant="outline"
                className="w-full @max-2xl:min-h-11"
                onClick={() => {
                  apply(null)
                  setOpen(false)
                  requestAnimationFrame(() => trigger.current?.focus())
                }}
              >
                <RotateCcw aria-hidden />
                {labels.restoreAmount}
              </Button>
            </PopoverContent>
          </Popover>
        ))}
    </div>
  )
}
