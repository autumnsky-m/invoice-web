import { createContext, useContext, useEffect, useRef, useState } from "react"
import { useFormContext } from "react-hook-form"
import { toast } from "sonner"
import { useEventCallback } from "usehooks-ts"

import {
  historyShortcut,
  recordEdit,
  travel,
  type Direction,
  type PlanHistory,
  type PlanSnapshot,
} from "@/lib/quote/history"
import { quoteLabels } from "@/lib/quote/labels"
import type { QuoteFormValues } from "@/lib/quote/types"

type Change = (
  label: string,
  edit: () => void,
  options?: {
    field?: string
    deleted?: string
    nextIndex?: number
  }
) => void

export const QuoteChangeContext = createContext<Change | null>(null)

export function useQuoteChange() {
  const change = useContext(QuoteChangeContext)
  if (!change) throw new Error("견적 내역에서만 편집할 수 있습니다.")
  return change
}

type InputSession = {
  field: string
  start: PlanHistory
  before: PlanSnapshot
}

// 알림 기록에 지난 견적의 편집 내용이 남지 않도록 닫을 때 연결을 끊습니다.
function showDeletion(message: string, undo: () => void) {
  let action: (() => void) | undefined = undo
  const id = toast.success(message, {
    action: { label: quoteLabels.editor.undo, onClick: () => action?.() },
  })
  return () => {
    action = undefined
    toast.dismiss(id)
  }
}

export function useQuoteHistory(
  index: number,
  locked: boolean,
  restore: (snapshot: PlanSnapshot) => void
) {
  const { getValues } = useFormContext<QuoteFormValues>()
  const [history, setHistory] = useState<PlanHistory>({ undo: [], redo: [] })
  // 포커스 이탈과 버튼 클릭이 연속으로 발생해도 마지막 편집까지 복구합니다.
  const current = useRef(history)
  const input = useRef<InputSession | null>(null)
  const dismissNotice = useRef<(() => void) | undefined>(undefined)

  function dismiss() {
    dismissNotice.current?.()
    dismissNotice.current = undefined
  }

  function remember(next: PlanHistory) {
    current.current = next
    setHistory(next)
  }

  const move = useEventCallback((direction: Direction) => {
    if (locked) return
    const result = travel(current.current, direction)
    if (!result) return
    dismiss()
    input.current = null
    remember(result.history)
    restore(result.snapshot)
  })

  const change: Change = (
    label,
    edit,
    { field, deleted, nextIndex = index } = {}
  ) => {
    if (locked) return
    const typing =
      field && input.current?.field === field ? input.current : null
    const start = typing?.start ?? current.current
    const before = typing?.before ?? {
      plans: structuredClone(getValues("plans")),
      index,
    }
    edit()
    const after = {
      plans: structuredClone(getValues("plans")),
      index: nextIndex,
    }
    const next = recordEdit(start, { label, before, after })
    input.current = field ? { field, start, before } : null
    if (next === current.current) return
    dismiss()
    remember(next)
    if (deleted)
      dismissNotice.current = showDeletion(deleted, () => move("undo"))
  }

  useEffect(() => {
    if (locked) return
    function shortcut(event: KeyboardEvent) {
      const direction = historyShortcut(event)
      if (!direction || event.defaultPrevented) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest(
            "input, textarea, select, [role=textbox], [role=menu], [role=dialog], [role=alertdialog]"
          ))
      )
        return
      if (
        document.querySelector(
          '[role="dialog"][data-open], [role="alertdialog"][data-open], [role="menu"][data-open]'
        )
      )
        return
      if (current.current[direction].length) {
        event.preventDefault()
        move(direction)
      }
    }
    document.addEventListener("keydown", shortcut)
    return () => document.removeEventListener("keydown", shortcut)
  }, [locked, move])

  useEffect(() => () => dismiss(), [])

  return {
    change,
    move,
    endInput: () => {
      input.current = null
    },
    undo: history.undo.at(-1)?.label,
    redo: history.redo.at(-1)?.label,
  }
}
