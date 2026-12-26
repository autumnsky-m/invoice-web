import { useRef } from "react"

import {
  descriptionMinimum,
  descriptionWidth,
  type ColumnWidths,
  type SizedColumnKey,
} from "@/lib/quote/item-columns"
import { cn } from "@/lib/utils"

/** 머리글 칸의 경계선입니다. 끌거나 좌우 방향키로 열 너비를 바꿉니다. */
export function ColumnResizeHandle({
  column,
  label,
  widths,
  minimum,
  onStart,
  onDrag,
  onCommit,
  onCancel,
  onStep,
}: {
  column: SizedColumnKey
  label: string
  widths: ColumnWidths
  minimum: number
  onStart: () => void
  onDrag: (offset: number) => void
  onCommit: () => void
  onCancel: () => void
  onStep: (move: 1 | -1) => void
}) {
  const startX = useRef<number | null>(null)
  const percent = (width: number) => Math.round(width / 10)
  const now = percent(widths[column])

  function finish(commit: boolean) {
    if (startX.current === null) return
    startX.current = null
    if (commit) onCommit()
    else onCancel()
  }

  return (
    <span
      role="separator"
      aria-orientation="vertical"
      aria-label={`${label} 열 너비`}
      aria-valuenow={now}
      aria-valuetext={`${now}%`}
      aria-valuemin={percent(minimum)}
      aria-valuemax={percent(
        widths[column] + descriptionWidth(widths) - descriptionMinimum
      )}
      tabIndex={0}
      title="끌거나 좌우 방향키로 너비 조정"
      className={cn(
        "absolute inset-y-0 z-10 w-2.5 cursor-col-resize touch-none rounded-sm select-none focus-visible:outline-ring pointer-coarse:w-6",
        "after:absolute after:inset-y-2 after:left-1/2 after:w-px after:-translate-x-1/2 after:bg-foreground/10",
        "hover:after:w-0.5 hover:after:bg-primary/40 focus-visible:after:w-0.5 focus-visible:after:bg-primary/70 active:after:w-0.5 active:after:bg-primary/40",
        // 항목은 오른쪽 선, 나머지는 왼쪽 선을 잡습니다.
        column === "name"
          ? "right-0 translate-x-1/2"
          : "left-0 -translate-x-1/2"
      )}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        // Esc로 취소할 수 있게 초점을 둡니다.
        event.currentTarget.focus({ preventScroll: true })
        event.currentTarget.setPointerCapture(event.pointerId)
        startX.current = event.clientX
        onStart()
      }}
      onPointerMove={(event) => {
        if (startX.current !== null) onDrag(event.clientX - startX.current)
      }}
      onPointerUp={() => finish(true)}
      onPointerCancel={() => finish(false)}
      onLostPointerCapture={() => finish(false)}
      onKeyDown={(event) => {
        if (event.key === "Escape") finish(false)
        else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault()
          if (startX.current === null)
            onStep(event.key === "ArrowRight" ? 1 : -1)
        }
      }}
    />
  )
}
