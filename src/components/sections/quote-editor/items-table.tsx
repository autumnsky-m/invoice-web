import { ListPlus, Plus, RotateCcw } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useFieldArray, useFormContext, useWatch } from "react-hook-form"
import { useMediaQuery } from "react-responsive"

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
import { useColumnResize } from "@/hooks/use-column-resize"
import { useQuoteChange } from "@/hooks/use-quote-history"
import { formatNumber } from "@/lib/format"
import { calculatePlan } from "@/lib/quote/calculate"
import {
  groupItems,
  moveGroup,
  editItem,
  canMerge,
  itemBlocks,
  type ItemAction,
  normalizeItems,
} from "@/lib/quote/groups"
import type { SizedColumnKey } from "@/lib/quote/item-columns"
import { quoteLabels } from "@/lib/quote/labels"
import type { QuoteItem } from "@/lib/validations/quote"

import { ColumnResizeHandle } from "./column-resize-handle"
import { GroupDialog, GroupHeading, type GroupAction } from "./group-controls"
import { ItemRow } from "./item-row"
import { ItemsSummary } from "./items-summary"
import type { QuoteFormValues } from "./quote-editor"

const labels = quoteLabels.item

function ItemColumns({ disabled }: { disabled: boolean }) {
  const {
    descriptionRef,
    current,
    minimum,
    styleOf,
    start,
    drag,
    commit,
    cancel,
    step,
  } = useColumnResize()
  const handle = (column: SizedColumnKey) =>
    !disabled &&
    current && (
      <ColumnResizeHandle
        column={column}
        label={labels[column]}
        widths={current}
        minimum={minimum(column)}
        onStart={() => start(column)}
        onDrag={drag}
        onCommit={commit}
        onCancel={cancel}
        onStep={(move) => step(column, move)}
      />
    )

  return (
    <>
      <colgroup className="@max-2xl:hidden">
        <col className="w-14" />
        <col className="w-28 @min-[68rem]:w-36" style={styleOf("name")} />
        {/* 960px 표에서도 내역에 220px 이상 남기고, 늘어나는 폭은 내역에 배정합니다. */}
        <col />
        <col className="w-15 @min-[68rem]:w-18" style={styleOf("quantity")} />
        <col className="w-15 @min-[68rem]:w-18" style={styleOf("days")} />
        <col className="w-26 @min-[68rem]:w-28" style={styleOf("unitPrice")} />
        <col className="w-30 @min-[68rem]:w-32" style={styleOf("amount")} />
        <col className="w-29 @min-[68rem]:w-30" style={styleOf("note")} />
        <col className="w-18 @min-[68rem]:w-19" />
        <col className="w-10 @min-[68rem]:w-11" />
      </colgroup>
      <TableHeader className="sticky top-0 z-10 bg-muted shadow-[0_1px_0_var(--border)] @max-2xl:hidden [&_th]:h-10 [&_th]:text-center [&_th]:font-semibold">
        <TableRow className="border-0">
          <TableHead>순서</TableHead>
          <TableHead aria-label="항목 (발행 시 필수)" className="relative">
            <Tooltip>
              <TooltipTrigger
                type="button"
                className="relative inline-flex cursor-help items-center rounded-sm align-middle focus-visible:outline-ring"
                aria-label="항목 (발행 시 필수)"
              >
                {labels.name}
                <span
                  aria-hidden
                  className="absolute left-full ml-1.5 size-1.5 rotate-45 rounded-[1px] bg-primary"
                />
              </TooltipTrigger>
              <TooltipContent>
                발행하려면 모든 품목에 구분과 항목을 입력하세요.
              </TooltipContent>
            </Tooltip>
            {handle("name")}
          </TableHead>
          <TableHead ref={descriptionRef}>{labels.description}</TableHead>
          <TableHead aria-label={labels.quantity} className="relative">
            {handle("quantity")}
            {labels.quantity}
          </TableHead>
          <TableHead aria-label={labels.days} className="relative">
            {handle("days")}
            {labels.days}
          </TableHead>
          <TableHead
            aria-label={`${labels.unitPrice} (원)`}
            className="relative"
          >
            {handle("unitPrice")}
            {labels.unitPrice} (원)
          </TableHead>
          <TableHead aria-label={`${labels.amount} (원)`} className="relative">
            {handle("amount")}
            {labels.amount} (원)
          </TableHead>
          <TableHead aria-label={labels.note} className="relative">
            {handle("note")}
            {labels.note}
          </TableHead>
          <TableHead className="px-0">{quoteLabels.excluded}</TableHead>
          <TableHead>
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
  const record = useQuoteChange()
  const name = `plans.${planIndex}.items` as const
  const { fields, replace } = useFieldArray({
    control,
    name,
    keyName: "key",
  })
  const [items, managementRate, profitRate, roundingUnit] = useWatch({
    control,
    name: [name, "managementRate", "profitRate", "roundingUnit"] as const,
  })
  const columnWidths = useWatch({ control, name: "columnWidths" })
  const amounts = calculatePlan(items, {
    managementRate,
    profitRate,
    roundingUnit,
  })
  const groups = groupItems(fields.map((field, index) => ({ ...field, index })))
  const numbers: number[] = []
  let count = 0
  for (const field of fields)
    numbers.push(field.continuesItem ? count : ++count)
  const names = groups.map((group) => group.category)
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [action, setAction] = useState<GroupAction | null>(null)
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const focusRow = useRef<number | null>(null)
  const touch = useMediaQuery({ query: "(pointer: coarse)" })

  // Enter는 같은 칸의 아래 행으로 옮깁니다. 줄바꿈은 Shift+Enter입니다.
  function moveToNextRow(event: React.KeyboardEvent<HTMLTableElement>) {
    const target = event.target as HTMLElement
    const cell = target.dataset.cell
    if (event.key !== "Enter" || !cell) return
    // 휴대폰·태블릿의 Enter는 줄바꿈으로 둡니다. 조합 중인 한글은 확정만 합니다.
    if (touch || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    const cells = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(`[data-cell="${cell}"]`)
    )
    cells[cells.indexOf(target) + 1]?.focus()
  }

  // 편집 중인 값은 fields 스냅샷이 아닌 폼에서 읽습니다. 구조 변경 뒤에도 대상 행으로 복귀합니다.
  function commit(
    label: string,
    rows: QuoteItem[],
    focusId?: string,
    deleted?: string
  ) {
    const ordered = normalizeItems(rows)
    const index = ordered.findIndex((item) => item.id === focusId)
    if (index >= 0 || !ordered.length) focusRow.current = index
    const available = new Set(ordered.map((item) => item.category))
    setCollapsed((prev) =>
      prev.filter(
        (key) => available.has(key) && key !== ordered[index]?.category
      )
    )
    record(label, () => replace(ordered), { deleted })
  }
  useEffect(() => {
    const index = focusRow.current
    if (index === null) return
    if (index < 0) addButtonRef.current?.focus()
    else
      setFocus(
        `${name}.${index}.${fields[index].continuesItem ? "description" : "name"}`
      )
    focusRow.current = null
  }, [fields, name, setFocus])

  function addItem(category: string, parentId?: string) {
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
    commit(
      parentId
        ? "내역 추가"
        : names.includes(category)
          ? "행 추가"
          : "구분 추가",
      parentId
        ? editItem(current, parentId, { type: "append", detail: item })
        : [...current, item],
      item.id
    )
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
        names.includes(category) ? "구분 합치기" : "구분 이름 변경",
        changed,
        current.find((item) => item.category === action.category)?.id
      )
    } else {
      const remaining = current.filter(
        (item) => item.category !== action.category
      )
      commit(
        "구분 삭제",
        remaining,
        undefined,
        `‘${action.category || "미분류"}’ 구분을 삭제했습니다.`
      )
    }
    setAction(null)
  }

  function applyAction(index: number, change: ItemAction) {
    if (disabled) return
    const current = getValues(name)
    const { id } = current[index]
    const next = editItem(current, id, change)
    if (next === current) return
    const multiple =
      current[index].continuesItem || current[index + 1]?.continuesItem
    const label = {
      move: "항목 이동",
      moveDetail: "내역 이동",
      transfer: "구분 이동",
      append: "내역 추가",
      merge: "항목 합치기",
      split: "항목 분리",
      remove: multiple ? "내역 삭제" : "행 삭제",
    }[change.type]
    if (change.type === "remove") {
      commit(
        label,
        next,
        undefined,
        multiple ? "내역을 삭제했습니다." : "행을 삭제했습니다."
      )
    } else commit(label, next, id)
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
              onKeyDown={moveToNextRow}
              className="table-fixed @max-2xl:block @2xl:min-w-[60rem]"
            >
              <ItemColumns disabled={disabled} />
              {groups.map(({ category, rows }, groupIndex) => {
                const title = category || "미분류"
                const blocks = itemBlocks(rows)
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
                      count={blocks.length}
                      detailCount={rows.length}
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
                        commit(
                          "구분 이동",
                          moveGroup(getValues(name), category, direction)
                        )
                      }
                      onAction={setAction}
                    />
                    {!closed && (
                      <>
                        {blocks.map((block, i) =>
                          block.map(({ key, index, id }, detailIndex) => (
                            <ItemRow
                              key={key}
                              path={`${name}.${index}`}
                              number={numbers[index]}
                              detailIndex={detailIndex}
                              detailCount={block.length}
                              first={i === 0}
                              last={i === blocks.length - 1}
                              amount={amounts.itemAmounts[id] ?? null}
                              automatic={amounts.automaticAmounts[id] ?? null}
                              disabled={disabled}
                              destinations={destinations}
                              mergeable={
                                i > 0 &&
                                canMerge(
                                  items[blocks[i - 1][0].index]?.name,
                                  items[index]?.name ?? ""
                                )
                              }
                              onAddDetail={() => addItem(category, id)}
                              onNameChange={(value) => {
                                for (const detail of block.slice(1)) {
                                  setValue(
                                    `${name}.${detail.index}.name`,
                                    value,
                                    { shouldDirty: true }
                                  )
                                }
                              }}
                              onAction={(change) => applyAction(index, change)}
                            />
                          ))
                        )}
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
            {!disabled && columnWidths && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setValue("columnWidths", null, { shouldDirty: true })
                  // 사라지는 버튼의 초점을 옆 버튼으로 옮깁니다.
                  addButtonRef.current?.focus()
                }}
                className="h-9 @max-2xl:hidden"
              >
                <RotateCcw aria-hidden />열 너비 초기화
              </Button>
            )}
            <span>
              구분 {groups.length}개 · 항목 {count}개 · 내역 {fields.length}개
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
