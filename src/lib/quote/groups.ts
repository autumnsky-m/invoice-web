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

// 행을 옮길 때는 대상 구분의 마지막에 붙이고, 구분 자체를 바꿀 때는 첫 등장 순서를 지킵니다.
export function moveToGroup(items: QuoteItem[], id: string, category: string) {
  const chosen = items.find((item) => item.id === id)
  if (!chosen || chosen.category === category) return items
  return [...items.filter((item) => item.id !== id), { ...chosen, category }]
}
