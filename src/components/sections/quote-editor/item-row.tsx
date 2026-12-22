import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Ellipsis,
  Trash2,
} from "lucide-react"
import { Controller, useFormContext, useWatch } from "react-hook-form"

import { NumberInput } from "@/components/common/number-input"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { numericError } from "@/lib/quote/numbers"
import { TableCell, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { formatNumber } from "@/lib/format"
import { quoteLabels } from "@/lib/quote/labels"
import { cn } from "@/lib/utils"

import type { QuoteFormValues } from "./quote-editor"

type RowPath = `plans.${number}.items.${number}`
type ItemRowProps = {
  path: RowPath
  index: number
  first: boolean
  last: boolean
  destinations: string[]
  onTransfer: (category: string) => void
  amount: number | null
  disabled: boolean
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
}

const labels = quoteLabels.item
const inputStyle =
  "h-9 min-h-9 rounded-md bg-transparent px-2 text-sm leading-5 enabled:hover:border-input disabled:border-transparent disabled:bg-transparent disabled:opacity-100 @2xl:border-transparent @2xl:group-focus-within/row:bg-card @2xl:group-focus-within/row:not-focus-visible:border-input @2xl:focus-visible:border-ring"

function ItemAmount({ path, amount }: Pick<ItemRowProps, "path" | "amount">) {
  const { control } = useFormContext<QuoteFormValues>()
  const excluded = useWatch({ control, name: `${path}.excluded` })
  if (excluded) {
    return (
      <span className="rounded-md bg-secondary px-2 py-1 text-xs font-medium text-muted-foreground">
        {quoteLabels.excluded}
      </span>
    )
  }
  return amount === null ? null : formatNumber(amount)
}

export function ItemRow({
  path,
  index,
  first,
  last,
  destinations,
  onTransfer,
  amount,
  disabled,
  onMove,
  onRemove,
}: ItemRowProps) {
  const { control } = useFormContext<QuoteFormValues>()
  const row = `${index + 1}행`

  function textCell(key: "name" | "description" | "note") {
    return (
      <TableCell
        className={cn("col-span-full", key === "note" && "col-span-3")}
      >
        <span className="mb-1 block text-xs text-muted-foreground @2xl:hidden">
          {labels[key]}
          {key === "name" && (
            <span className="ml-1 text-primary">발행 시 필수</span>
          )}
        </span>
        <Controller
          control={control}
          name={`${path}.${key}`}
          render={({ field }) => (
            <Textarea
              {...field}
              rows={1}
              placeholder={
                disabled ? undefined : key === "name" ? "항목 입력" : undefined
              }
              aria-label={`${row} ${labels[key]}`}
              disabled={disabled}
              className={cn(
                inputStyle,
                "h-auto resize-none overflow-hidden py-2 tracking-tight wrap-anywhere break-keep whitespace-pre-wrap focus-visible:ring-1 focus-visible:ring-ring @2xl:pr-1",
                key === "name" && "font-medium"
              )}
            />
          )}
        />
      </TableCell>
    )
  }

  function numberCell(key: "quantity" | "days" | "unitPrice") {
    return (
      <TableCell className={key === "unitPrice" ? "col-span-2" : undefined}>
        <span className="mb-1 block text-xs text-muted-foreground @2xl:hidden">
          {labels[key]}
        </span>
        <Controller
          name={`${path}.${key}`}
          control={control}
          render={({ field }) => {
            const error = numericError(key, field.value)
            return (
              <>
                <NumberInput
                  id={field.name}
                  name={field.name}
                  ref={field.ref}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={disabled}
                  step={key === "unitPrice" ? 1 : 0.01}
                  aria-label={`${row} ${labels[key]}`}
                  aria-invalid={!!error}
                  aria-describedby={error ? field.name + "-error" : undefined}
                  className={cn(inputStyle, "@2xl:pl-1")}
                />
                {error && (
                  <span
                    id={field.name + "-error"}
                    className="block text-xs break-keep whitespace-normal text-destructive"
                  >
                    {error}
                  </span>
                )}
              </>
            )
          }}
        />
      </TableCell>
    )
  }

  return (
    <TableRow className="group/row focus-within:bg-accent/30 @max-2xl:grid @max-2xl:grid-cols-4 @max-2xl:gap-2.5 @max-2xl:p-4 @2xl:divide-x @2xl:divide-muted @max-2xl:[&>td]:min-w-0 @max-2xl:[&>td]:p-0 @2xl:[&>td]:px-1 @2xl:[&>td]:py-0.5">
      <TableCell className="col-span-3">
        <div className="flex items-center gap-1 text-muted-foreground @2xl:justify-center">
          <span className="min-w-5 text-center text-xs font-medium tabular-nums">
            {index + 1}
            <span className="@2xl:hidden">행</span>
          </span>
          <div className="flex @2xl:flex-col">
            {([-1, 1] as const).map((direction) => {
              const Icon = direction === -1 ? ChevronUp : ChevronDown
              const label = direction === -1 ? "위로 이동" : "아래로 이동"
              return (
                <Button
                  key={direction}
                  type="button"
                  title={label}
                  aria-label={`${row} ${label}`}
                  size="icon-xs"
                  variant="ghost"
                  disabled={disabled || (direction === -1 ? first : last)}
                  onClick={() => onMove(direction)}
                  className="h-5 hover:bg-accent hover:text-primary disabled:opacity-25 @max-2xl:size-11 [&_svg]:size-4"
                >
                  <Icon aria-hidden />
                </Button>
              )
            })}
          </div>
        </div>
      </TableCell>
      {textCell("name")}
      {textCell("description")}
      {numberCell("quantity")}
      {numberCell("days")}
      {numberCell("unitPrice")}
      <TableCell className="text-right font-semibold tabular-nums @max-2xl:order-last @max-2xl:col-span-full @max-2xl:flex @max-2xl:justify-between @max-2xl:pt-1 @2xl:pr-3!">
        <span className="font-medium @2xl:hidden">{labels.amount} (원)</span>
        <ItemAmount path={path} amount={amount} />
      </TableCell>
      {textCell("note")}
      <TableCell className="text-center">
        <span className="mb-1 block text-xs text-muted-foreground @2xl:hidden">
          {quoteLabels.excluded}
        </span>
        <Controller
          name={`${path}.excluded`}
          control={control}
          render={({ field }) => (
            <Checkbox
              name={field.name}
              ref={field.ref}
              checked={field.value}
              onCheckedChange={field.onChange}
              onBlur={field.onBlur}
              aria-label={`${row} ${quoteLabels.excluded}`}
              disabled={disabled}
              className="mx-auto my-2.5 @max-2xl:my-3.5 @max-2xl:after:-inset-x-[15px] @max-2xl:after:-inset-y-[15px]"
            />
          )}
        />
      </TableCell>
      <TableCell className="text-center @max-2xl:col-start-4 @max-2xl:row-start-1 @max-2xl:text-right">
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={disabled}
            render={
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={row + " 더보기"}
                className="text-muted-foreground @max-2xl:size-11"
              />
            }
          >
            <Ellipsis aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {destinations.map((category) => (
              <DropdownMenuItem
                key={category}
                onClick={() => onTransfer(category)}
              >
                <ArrowRight aria-hidden />
                <span className="truncate">
                  {category || "미분류"} 그룹으로 이동
                </span>
              </DropdownMenuItem>
            ))}
            {!!destinations.length && <DropdownMenuSeparator />}
            <DropdownMenuItem variant="destructive" onClick={onRemove}>
              <Trash2 aria-hidden />행 삭제
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )
}
