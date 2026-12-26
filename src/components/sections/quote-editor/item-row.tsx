import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Ellipsis,
  Trash2,
  Plus,
  Combine,
  Split,
} from "lucide-react"
import { Controller, useFormContext } from "react-hook-form"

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
import { useQuoteChange } from "@/hooks/use-quote-history"
import { numericError } from "@/lib/quote/numbers"
import { TableCell, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import type { ItemAction } from "@/lib/quote/groups"
import { ItemAmount } from "./item-amount"
import { quoteLabels } from "@/lib/quote/labels"
import { cn } from "@/lib/utils"

import type { QuoteFormValues } from "./quote-editor"

type RowPath = `plans.${number}.items.${number}`
type ItemRowProps = {
  path: RowPath
  number: number
  detailCount: number
  detailIndex: number
  first: boolean
  last: boolean
  destinations: string[]
  automatic: number | null
  mergeable: boolean
  onNameChange: (value: string) => void
  onAddDetail: () => void
  amount: number | null
  disabled: boolean
  onAction: (action: ItemAction) => void
}

const labels = quoteLabels.item
const inputStyle =
  "h-9 min-h-9 rounded-md bg-transparent px-2 text-sm leading-5 enabled:hover:border-input disabled:border-transparent disabled:bg-transparent disabled:opacity-100 @2xl:border-transparent @2xl:group-focus-within/row:bg-card @2xl:group-focus-within/row:not-focus-visible:border-input @2xl:focus-visible:border-ring"

export function ItemRow({
  path,
  number,
  detailIndex,
  detailCount,
  first,
  last,
  destinations,
  mergeable,
  onAddDetail,
  onNameChange,
  onAction,
  amount,
  automatic,
  disabled,
}: ItemRowProps) {
  const { control } = useFormContext<QuoteFormValues>()
  const record = useQuoteChange()
  const head = detailIndex === 0
  const multiple = detailCount > 1
  const itemLabel = `${number}행`
  const row = multiple ? `${itemLabel} 내역 ${detailIndex + 1}` : itemLabel

  function textCell(key: "name" | "description" | "note") {
    return (
      <TableCell
        rowSpan={key === "name" ? detailCount : undefined}
        className={cn("col-span-full", key === "note" && "col-span-3")}
      >
        <span
          className={cn(
            "mb-1 block text-xs text-muted-foreground @2xl:hidden",
            key === "description" && !head && "sr-only"
          )}
        >
          {labels[key]}
          {key === "description" && multiple && " 1"}
          {key === "name" && (
            <span className="ml-1 text-primary">발행 시 필수</span>
          )}
        </span>
        <div className={key === "name" ? "flex items-center gap-1" : undefined}>
          <Controller
            control={control}
            name={`${path}.${key}`}
            render={({ field }) => (
              <Textarea
                {...field}
                onChange={(event) => {
                  const value = event.target.value
                  record(
                    labels[key] + " 수정",
                    () => {
                      field.onChange(value)
                      if (key === "name") onNameChange(value)
                    },
                    { field: field.name }
                  )
                }}
                rows={1}
                data-cell={key}
                placeholder={
                  disabled
                    ? undefined
                    : key === "name"
                      ? "항목 입력"
                      : undefined
                }
                aria-label={
                  multiple && key === "description"
                    ? row
                    : `${key === "name" ? itemLabel : row} ${labels[key]}`
                }
                disabled={disabled}
                className={cn(
                  inputStyle,
                  "h-auto resize-none overflow-hidden py-2 tracking-tight wrap-anywhere break-keep whitespace-pre-wrap focus-visible:ring-1 focus-visible:ring-ring @2xl:pr-1",
                  key === "name" && "min-w-0 font-medium"
                )}
              />
            )}
          />
          {key === "name" && !disabled && (
            <Button
              type="button"
              aria-label={`${itemLabel} 내역 추가`}
              title={quoteLabels.editor.addDetail}
              variant="ghost"
              size="sm"
              onClick={onAddDetail}
              className="shrink-0 gap-1 rounded-md bg-accent/65 px-2 text-xs text-primary hover:bg-accent @max-2xl:min-h-11 @2xl:mr-1 @2xl:size-6 @2xl:p-0"
            >
              <Plus aria-hidden className="size-3.5" />
              <span className="@2xl:sr-only">
                {quoteLabels.editor.addDetail}
              </span>
            </Button>
          )}
        </div>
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
                  data-cell={key}
                  id={field.name}
                  name={field.name}
                  ref={field.ref}
                  value={field.value}
                  onValueChange={(value) =>
                    record(labels[key] + " 수정", () => field.onChange(value), {
                      field: field.name,
                    })
                  }
                  onBlur={field.onBlur}
                  disabled={disabled}
                  aria-label={`${row} ${labels[key]}`}
                  aria-invalid={!!error}
                  aria-describedby={error ? field.name + "-error" : undefined}
                  className={cn(
                    inputStyle,
                    key === "unitPrice" ? "@2xl:pl-1" : "px-1 text-center"
                  )}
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
    <TableRow className="group/row border-dashed border-slate-300/80 focus-within:bg-accent/30 nth-last-2:border-solid nth-last-2:border-border @max-2xl:grid @max-2xl:grid-cols-4 @max-2xl:gap-2.5 @max-2xl:p-4 @2xl:divide-x @2xl:divide-muted @max-2xl:[&>td]:min-w-0 @max-2xl:[&>td]:p-0 @2xl:[&>td]:px-1 @2xl:[&>td]:py-0.5">
      {head && (
        <TableCell rowSpan={detailCount} className="col-span-3">
          <div className="flex items-center gap-1 text-muted-foreground @2xl:justify-center">
            <span className="min-w-5 text-center text-xs font-medium tabular-nums">
              {number}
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
                    aria-label={`${itemLabel} ${label}`}
                    size="icon-xs"
                    variant="ghost"
                    disabled={disabled || (direction === -1 ? first : last)}
                    onClick={() => onAction({ type: "move", direction })}
                    className="h-5 hover:bg-accent hover:text-primary disabled:opacity-25 @max-2xl:size-11 [&_svg]:size-4"
                  >
                    <Icon aria-hidden />
                  </Button>
                )
              })}
            </div>
          </div>
        </TableCell>
      )}
      {head && textCell("name")}
      {!head && (
        <TableCell className="col-span-3 flex items-center text-xs font-medium text-muted-foreground @2xl:hidden">
          내역 {detailIndex + 1}
        </TableCell>
      )}
      {textCell("description")}
      {numberCell("quantity")}
      {numberCell("days")}
      {numberCell("unitPrice")}
      <TableCell className="text-right font-semibold tabular-nums @max-2xl:order-last @max-2xl:col-span-full @max-2xl:flex @max-2xl:items-center @max-2xl:justify-between @max-2xl:pt-1 @2xl:pr-3!">
        <span className="shrink-0 font-medium @2xl:hidden">
          {labels.amount} (원)
        </span>
        <ItemAmount
          path={path}
          row={row}
          amount={amount}
          automatic={automatic}
          disabled={disabled}
        />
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
              onCheckedChange={(checked) =>
                record(checked ? "합계 제외" : "합계 제외 해제", () =>
                  field.onChange(checked)
                )
              }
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
          <DropdownMenuContent align="end" className="w-56">
            {head && mergeable && (
              <DropdownMenuItem onClick={() => onAction({ type: "merge" })}>
                <Combine aria-hidden />
                {quoteLabels.editor.mergeItem}
              </DropdownMenuItem>
            )}
            {multiple && (
              <>
                <DropdownMenuItem
                  disabled={head}
                  onClick={() =>
                    onAction({ type: "moveDetail", direction: -1 })
                  }
                >
                  <ChevronUp aria-hidden />
                  내역 위로 이동
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={detailIndex === detailCount - 1}
                  onClick={() => onAction({ type: "moveDetail", direction: 1 })}
                >
                  <ChevronDown aria-hidden />
                  내역 아래로 이동
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onAction({ type: "split" })}>
                  <Split aria-hidden />
                  {quoteLabels.editor.splitItem}
                </DropdownMenuItem>
              </>
            )}
            {(multiple || mergeable) && <DropdownMenuSeparator />}
            {destinations.map((category) => (
              <DropdownMenuItem
                key={category}
                onClick={() => onAction({ type: "transfer", category })}
              >
                <ArrowRight aria-hidden />
                <span className="truncate">
                  {multiple && "항목 전체를 "}
                  {category || "미분류"} 그룹으로 이동
                </span>
              </DropdownMenuItem>
            ))}
            {!!destinations.length && <DropdownMenuSeparator />}
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onAction({ type: "remove" })}
            >
              <Trash2 aria-hidden />
              {multiple ? "내역 삭제" : "행 삭제"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )
}
