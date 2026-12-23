import type { QuotePlan } from "@/lib/validations/quote"

export const historyLimit = 10
export type Direction = "undo" | "redo"

export type PlanSnapshot = {
  plans: QuotePlan[]
  index: number
}

type Edit = {
  label: string
  before: PlanSnapshot
  after: PlanSnapshot
}

export type PlanHistory = {
  undo: Edit[]
  redo: Edit[]
}

export function recordEdit(history: PlanHistory, edit: Edit): PlanHistory {
  // 선택한 안만 바뀌거나 값을 원래대로 입력한 경우에는 다시 실행도 유지합니다.
  if (JSON.stringify(edit.before.plans) === JSON.stringify(edit.after.plans))
    return history
  return { undo: [...history.undo, edit].slice(-historyLimit), redo: [] }
}

export function travel(history: PlanHistory, direction: Direction) {
  const entry = history[direction].at(-1)
  if (!entry) return null
  const backward = direction === "undo"
  const other = backward ? "redo" : "undo"
  return {
    snapshot: structuredClone(backward ? entry.before : entry.after),
    history: {
      ...history,
      [direction]: history[direction].slice(0, -1),
      [other]: [...history[other], entry],
    },
  }
}

export function historyShortcut(
  event: Pick<
    KeyboardEvent,
    "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "key" | "isComposing"
  >
): Direction | null {
  if (event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey))
    return null
  const key = event.key.toLowerCase()
  if (key === "z") return event.shiftKey ? "redo" : "undo"
  return key === "y" && !event.shiftKey ? "redo" : null
}
