import { ListPlus, Plus } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useFieldArray, useFormContext, useWatch } from "react-hook-form"

import { EmptyState } from "@/components/common/empty-state"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { formatNumber } from "@/lib/format"
import { calculatePlan } from "@/lib/quote/calculate"
import {
  groupItems,
  moveGroup,
  moveToGroup,
  normalizeItems,
} from "@/lib/quote/groups"
import { quoteLabels } from "@/lib/quote/labels"
import type { QuoteItem } from "@/lib/validations/quote"

import { GroupDialog, GroupHeading, type GroupAction } from "./group-controls"
import { ItemRow } from "./item-row"
import { ItemsSummary } from "./items-summary"
import type { QuoteFormValues } from "./quote-editor"

const labels = quoteLabels.item

function ItemColumns() {
  return (
    <>
      <colgroup className="@max-2xl:hidden">
        <col className="w-14" />
        <col className="w-36" />
        <col />
        <col className="w-18" />
        <col className="w-18" />
        <col className="w-28" />
        <col className="w-29" />
        <col className="w-30" />
        <col className="w-19" />
        <col className="w-11" />
      </colgroup>
      <TableHeader className="sticky top-0 z-10 bg-muted shadow-[0_1px_0_var(--border)] @max-2xl:hidden [&_th]:h-10 [&_th]:font-semibold">
        <TableRow className="border-0">
          <TableHead className="text-center">순서</TableHead>
          <TableHead className="pl-3">
            <Tooltip>
              <TooltipTrigger
                type="button"
                className="inline-flex cursor-help items-center gap-1.5 rounded-sm focus-visible:outline-ring"
                aria-label="항목 (발행 시 필수)"
              >
                {labels.name}
                <span
                  aria-hidden
                  className="size-1.5 rotate-45 rounded-[1px] bg-primary"
                />
              </TooltipTrigger>
              <TooltipContent>
                발행하려면 모든 품목에 구분과 항목을 입력하세요.
              </TooltipContent>
            </Tooltip>
          </TableHead>
          <TableHead className="pl-3">{labels.description}</TableHead>
          <TableHead className="pr-3 text-right">{labels.quantity}</TableHead>
          <TableHead className="pr-3 text-right">{labels.days}</TableHead>
          <TableHead className="pr-3 text-right">
            {labels.unitPrice} (원)
          </TableHead>
          <TableHead className="pr-3 text-right">
            {labels.amount} (원)
          </TableHead>
          <TableHead className="pl-3">{labels.note}</TableHead>
          <TableHead className="px-0 text-center">
            {quoteLabels.excluded}
          </TableHead>
          <TableHead className="text-center">
            <span className="sr-only">행 작업</span>
          </TableHead>
        </TableRow>
      </TableHeader>
    </>
  )
}

export function ItemsTable({
  planIndex,
  disabled,
}: {
  planIndex: number
  disabled: boolean
}) {
  const { control, getValues, setFocus, setValue } =
    useFormContext<QuoteFormValues>()
  const name = `plans.${planIndex}.items` as const
  const { fields, replace, move } = useFieldArray({
    control,
    name,
    keyName: "key",
  })
  const [items, managementRate, profitRate, roundingUnit] = useWatch({
    control,
    name: [name, "managementRate", "profitRate", "roundingUnit"] as const,
  })
  const amounts = calculatePlan(items, {
    managementRate,
    profitRate,
    roundingUnit,
  })
  const groups = groupItems(fields.map((field, index) => ({ ...field, index })))
  const names = groups.map((group) => group.category)
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [action, setAction] = useState<GroupAction | null>(null)
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const focusRow = useRef<number | null>(null)

  // 편집 중인 값은 fields 스냅샷이 아닌 폼에서 읽습니다. 구조 변경 뒤에도 대상 행으로 복귀합니다.
  function commit(rows: QuoteItem[], focusId?: string) {
    const ordered = normalizeItems(rows)
    const index = ordered.findIndex((item) => item.id === focusId)
    if (index >= 0 || !ordered.length) focusRow.current = index
    const available = new Set(ordered.map((item) => item.category))
    setCollapsed((prev) =>
      prev.filter(
        (key) => available.has(key) && key !== ordered[index]?.category
      )
    )
    replace(ordered)
  }
  useEffect(() => {
    const index = focusRow.current
    if (index === null) return
    if (index < 0) addButtonRef.current?.focus()
    else setFocus(`${name}.${index}.name`)
    focusRow.current = null
  }, [fields, name, setFocus])

  function addItem(category: string) {
    const current = getValues(name)
    const item: QuoteItem = {
      id: crypto.randomUUID(),
      category,
      name: "",
      description: "",
      quantity: null,
      days: null,
      unitPrice: null,
      excluded: false,
      note: "",
      position: current.length,
    }
    commit([...current, item], item.id)
  }

  function confirmGroup(category: string) {
    if (!action || disabled) return
    const current = getValues(name)
    if (action.type === "add") addItem(category)
    else if (action.type === "rename") {
      const changed = current.map((item) =>
        item.category === action.category ? { ...item, category } : item
      )
      commit(
        changed,
        current.find((item) => item.category === action.category)?.id
      )
    } else {
      const remaining = current.filter(
        (item) => item.category !== action.category
      )
      commit(remaining, remaining[0]?.id)
    }
    setAction(null)
  }

  function moveRow(index: number, direction: -1 | 1) {
    const to = index + direction
    focusRow.current = to
    move(index, to)
    for (const i of [index, to])
      setValue(`${name}.${i}.position`, i, { shouldDirty: true })
  }

  const addButton = !disabled && (
    <Button
      ref={addButtonRef}
      id="add-category"
      type="button"
      variant="outline"
      onClick={() => setAction({ type: "add" })}
      className="h-9 border-primary/25 px-3 font-semibold text-primary hover:bg-accent hover:text-primary"
    >
      <Plus aria-hidden />
      구분 추가
    </Button>
  )
  return (
    <>
      {fields.length === 0 ? (
        <EmptyState
          icon={ListPlus}
          title="등록된 품목이 없습니다"
          description={
            disabled
              ? undefined
              : "구분을 추가하면 첫 번째 품목을 입력할 수 있습니다."
          }
          action={addButton}
          className="mx-5 mb-5 bg-background/50 px-4 py-8"
        />
      ) : (
        <>
          <div className="border-y @max-2xl:[&_[data-slot=table-container]]:overflow-visible @2xl:[&_[data-slot=table-container]]:max-h-[min(67dvh,40rem)] @2xl:[&_[data-slot=table-container]]:scroll-pt-12">
            <Table
              aria-label="견적 내역"
              className="table-fixed @max-2xl:block @2xl:min-w-[60rem]"
            >
              <ItemColumns />
              {groups.map(({ category, rows }, groupIndex) => {
                const title = category || "미분류"
                const closed = collapsed.includes(category)
                const subtotal = amounts.invalidCategories.has(category)
                  ? "–"
                  : formatNumber(
                      amounts.categorySubtotals[groupIndex]?.amount ?? 0
                    ) + "원"
                const destinations = names.filter((value) => value !== category)
                return (
                  <TableBody
                    key={category}
                    aria-label={title}
                    className="border-b last:border-0 @max-2xl:block"
                  >
                    <GroupHeading
                      category={category}
                      index={groupIndex}
                      last={groupIndex === groups.length - 1}
                      count={rows.length}
                      disabled={disabled}
                      subtotal={subtotal}
                      collapsed={closed}
                      onToggle={() =>
                        setCollapsed((prev) =>
                          closed
                            ? prev.filter((key) => key !== category)
                            : [...prev, category]
                        )
                      }
                      onAdd={() => addItem(category)}
                      onMove={(direction) =>
                        commit(moveGroup(getValues(name), category, direction))
                      }
                      onAction={setAction}
                    />
                    {!closed && (
                      <>
                        {rows.map(({ key, index, id }, i) => (
                          <ItemRow
                            key={key}
                            path={`${name}.${index}`}
                            index={index}
                            first={i === 0}
                            last={i === rows.length - 1}
                            amount={amounts.itemAmounts[id] ?? null}
                            disabled={disabled}
                            destinations={destinations}
                            onTransfer={(target) =>
                              commit(
                                moveToGroup(getValues(name), id, target),
                                id
                              )
                            }
                            onMove={(direction) => moveRow(index, direction)}
                            onRemove={() => {
                              const rest = getValues(name).filter(
                                (item) => item.id !== id
                              )
                              commit(
                                rest,
                                rest[Math.min(index, rest.length - 1)]?.id
                              )
                            }}
                          />
                        ))}
                        <TableRow className="bg-background/70 font-semibold @max-2xl:flex @max-2xl:items-center @max-2xl:justify-between">
                          <TableCell
                            colSpan={6}
                            className="truncate px-5 py-2.5 text-muted-foreground @2xl:pl-16"
                          >
                            {title} {quoteLabels.categorySubtotal}
                          </TableCell>
                          <TableCell className="pr-3 text-right tabular-nums @max-2xl:pr-4">
                            {subtotal}
                          </TableCell>
                          <TableCell colSpan={3} className="@max-2xl:hidden" />
                        </TableRow>
                      </>
                    )}
                  </TableBody>
                )
              })}
            </Table>
          </div>
          <div className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm text-muted-foreground">
            {addButton}
            <span>
              구분 {groups.length}개 · 품목 {fields.length}개
            </span>
            <span className="ml-auto flex items-center gap-2 text-xs @max-2xl:hidden">
              <span
                aria-hidden
                className="size-1.5 rotate-45 rounded-[1px] bg-primary"
              />
              발행 시 구분과 항목 필수
            </span>
          </div>
        </>
      )}
      <ItemsSummary amounts={amounts} />
      {action && (
        <GroupDialog
          action={action}
          names={names}
          onClose={() => setAction(null)}
          onConfirm={confirmGroup}
        />
      )}
    </>
  )
}
