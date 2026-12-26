import { useRef, useState } from "react"
import { useFormContext, useWatch } from "react-hook-form"
import { useResizeObserver } from "usehooks-ts"

import {
  columnMinimums,
  fitColumnWidths,
  itemColumns,
  raiseToPixels,
  resizeColumn,
  type ColumnWidths,
  type ItemColumnKey,
  type SizedColumnKey,
} from "@/lib/quote/item-columns"
import type { QuoteFormValues } from "@/lib/quote/types"

type Layout = {
  pixels: Record<ItemColumnKey, number>
  data: number
  table: number
}

// 머리글 행은 순서 칸 다음에 7열이 오고, 그 뒤의 합계 제외·행 작업까지 세 칸은 고정 폭입니다.
function measure(description: HTMLTableCellElement | null): Layout | null {
  const row = description?.parentElement as HTMLTableRowElement | null
  const table = description?.closest("table")
  // 휴대폰의 카드형에서는 머리글이 숨겨져 폭이 없습니다.
  if (!row || !table || !description?.offsetWidth) return null
  const pixels = Object.fromEntries(
    itemColumns.map(({ key }, i) => [
      key,
      row.cells[i + 1].getBoundingClientRect().width,
    ])
  ) as Record<ItemColumnKey, number>
  return {
    pixels,
    data: Object.values(pixels).reduce((sum, width) => sum + width, 0),
    table: table.getBoundingClientRect().width,
  }
}

function sameLayout(a: Layout, b: Layout) {
  return (
    Math.abs(a.table - b.table) < 0.5 &&
    itemColumns.every(
      ({ key }) => Math.abs(a.pixels[key] - b.pixels[key]) < 0.5
    )
  )
}

// 금액이 두 줄로 나뉘지 않도록, 기본 너비 중 가장 좁은 값(w-26, w-30) 아래로는 줄이지 않습니다.
const pixelMinimums = { unitPrice: 104, amount: 120 }

// 선을 오른쪽으로 옮기면 항목은 넓어지고, 왼쪽 선을 잡는 나머지 열은 좁아집니다.
const direction = (key: SizedColumnKey) => (key === "name" ? 1 : -1)

export function useColumnResize() {
  const { control, setValue } = useFormContext<QuoteFormValues>()
  const saved = useWatch({ control, name: "columnWidths" })
  // 내역 칸은 다른 열이 바뀌어도 폭이 달라지므로 이 칸만 지켜봅니다.
  const descriptionRef = useRef<HTMLTableCellElement>(null!)
  const [layout, setLayout] = useState<Layout | null>(null)
  const [preview, setPreview] = useState<ColumnWidths | null>(null)
  const session = useRef<{
    key: SizedColumnKey
    start: ColumnWidths
    next: ColumnWidths
    data: number
  } | null>(null)

  function read() {
    const next = measure(descriptionRef.current)
    if (next)
      setLayout((prev) => (prev && sameLayout(prev, next) ? prev : next))
    return next
  }
  useResizeObserver({ ref: descriptionRef, box: "border-box", onResize: read })

  const fit = (widths: ColumnWidths, data: number) =>
    raiseToPixels(widths, pixelMinimums, data)
  const minimumOf = (key: SizedColumnKey, data: number) =>
    fit(columnMinimums, data)[key]

  const applied = preview ?? saved
  // 저장한 너비가 없으면 지금 화면의 폭이 조정의 출발점입니다.
  const current =
    layout && fit(applied ?? fitColumnWidths(layout.pixels), layout.data)

  function apply(widths: ColumnWidths) {
    setValue("columnWidths", widths, { shouldDirty: true })
  }

  return {
    descriptionRef,
    current,
    minimum: (key: SizedColumnKey) =>
      layout ? minimumOf(key, layout.data) : columnMinimums[key],
    /** 조정한 적이 없으면 undefined라 화면의 기본 너비를 씁니다. */
    styleOf(key: SizedColumnKey) {
      if (!applied || !layout || !current) return
      // 표 폭에 대한 비율이라 화면이 좁아져도 넘치지 않습니다.
      return { width: `${(current[key] * layout.data) / layout.table / 10}%` }
    },
    start(key: SizedColumnKey) {
      const now = read()
      if (!now) return
      const start = fit(saved ?? fitColumnWidths(now.pixels), now.data)
      session.current = { key, start, next: start, data: now.data }
    },
    drag(offset: number) {
      const active = session.current
      if (!active) return
      const { key, start, data } = active
      active.next = resizeColumn(
        start,
        key,
        ((direction(key) * offset) / data) * 1000,
        minimumOf(key, data)
      )
      setPreview(active.next)
    },
    commit() {
      const active = session.current
      session.current = null
      setPreview(null)
      // 누르기만 했거나 제자리로 돌아온 조작은 기본 너비를 바꾸지 않습니다.
      if (active && active.next[active.key] !== active.start[active.key])
        apply(active.next)
    },
    cancel() {
      session.current = null
      setPreview(null)
    },
    step(key: SizedColumnKey, move: 1 | -1) {
      if (!current || !layout) return
      const next = resizeColumn(
        current,
        key,
        direction(key) * move * 10,
        minimumOf(key, layout.data)
      )
      if (next[key] !== current[key]) apply(next)
    },
  }
}
