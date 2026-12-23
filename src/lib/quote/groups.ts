import type { QuoteItem } from "@/lib/validations/quote"

// 처음 등장한 구분 순서와 각 구분 안의 입력 순서를 함께 보존합니다.
export function groupItems<T extends Pick<QuoteItem, "category">>(items: T[]) {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const name = item.category.trim()
    const rows = groups.get(name)
    if (rows) rows.push(item)
    else groups.set(name, [item])
  }
  return Array.from(groups, ([category, rows]) => ({ category, rows }))
}

export function normalizeItems(items: QuoteItem[]): QuoteItem[] {
  return groupItems(items)
    .flatMap(({ category, rows }) => rows.map((row) => ({ ...row, category })))
    .map((row, position) => ({ ...row, position }))
}

export function moveGroup(
  items: QuoteItem[],
  category: string,
  direction: -1 | 1
) {
  const groups = groupItems(items)
  const index = groups.findIndex((group) => group.category === category)
  const next = index + direction
  if (index < 0 || !groups[next]) return items
  const [group] = groups.splice(index, 1)
  groups.splice(next, 0, group)
  return groups.flatMap((group) => group.rows)
}

export function isValidContinuation(items: QuoteItem[], index: number) {
  const item = items[index]
  const previous = items[index - 1]
  return (
    !item.continuesItem ||
    (!!previous &&
      previous.category.trim() === item.category.trim() &&
      previous.name === item.name)
  )
}

// 항목명은 편집할 수 있으므로, 연결은 이름 비교가 아닌 명시적인 표시로만 결정합니다.
export function itemBlocks<T extends { continuesItem?: boolean }>(rows: T[]) {
  const blocks: T[][] = []
  for (const row of rows) {
    const last = blocks.at(-1)
    if (last && row.continuesItem) last.push(row)
    else blocks.push([row])
  }
  return blocks
}

export type ItemAction =
  | { type: "move" | "moveDetail"; direction: -1 | 1 }
  | { type: "transfer"; category: string }
  | { type: "append"; detail: QuoteItem }
  | { type: "remove" | "merge" | "split" }

export function canMerge(previous: string | undefined, name: string) {
  return !!name.trim() && name.trim() === previous?.trim()
}

// 구조 변경은 먼저 항목 단위로 처리하고 마지막에 내역별 연결 표시를 다시 붙입니다.
export function editItem(items: QuoteItem[], id: string, action: ItemAction) {
  const blocks = itemBlocks(items)
  const index = blocks.findIndex((rows) => rows.some((row) => row.id === id))
  const rows = blocks[index]
  if (!rows) return items
  const { category, name } = rows[0]
  const detail = rows.findIndex((row) => row.id === id)
  switch (action.type) {
    case "move": {
      const next = index + action.direction
      if (blocks[next]?.[0].category !== category) return items
      blocks.splice(index, 1)
      blocks.splice(next, 0, rows)
      break
    }
    case "transfer":
      if (category === action.category) return items
      blocks.splice(index, 1)
      blocks.push(rows.map((row) => ({ ...row, category: action.category })))
      break
    case "moveDetail": {
      const next = detail + action.direction
      if (!rows[next]) return items
      const [row] = rows.splice(detail, 1)
      rows.splice(next, 0, row)
      break
    }
    case "append":
      rows.push({ ...action.detail, name, category })
      break
    case "merge": {
      const previous = blocks[index - 1]
      if (
        previous?.[0].category !== category ||
        !canMerge(previous[0].name, name)
      )
        return items
      previous.push(...rows.map((row) => ({ ...row, name: previous[0].name })))
      blocks.splice(index, 1)
      break
    }
    case "split": {
      if (rows.length < 2) return items
      const extracted = rows.splice(detail, 1)
      blocks.splice(detail === 0 ? index : index + 1, 0, extracted)
      break
    }
    case "remove":
      rows.splice(detail, 1)
      break
  }
  return normalizeItems(
    blocks.flatMap((block) =>
      block.map((row, i) => {
        const continuesItem = i > 0
        return Boolean(row.continuesItem) === continuesItem
          ? row
          : { ...row, continuesItem }
      })
    )
  )
}

export function moveToGroup(items: QuoteItem[], id: string, category: string) {
  return editItem(items, id, { type: "transfer", category })
}
