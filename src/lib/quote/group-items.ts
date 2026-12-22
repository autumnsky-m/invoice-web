import { groupItems as groupByCategory } from "./groups"

// 구분을 모은 뒤 그 안에서 이어지는 같은 항목만 한 번 표시합니다.
export function groupItems<T extends { category: string; name: string }>(
  rows: T[]
) {
  return groupByCategory(rows).map(({ category, rows }, index) => {
    const items: { name: string; rows: T[] }[] = []
    for (const row of rows) {
      const previous = items.at(-1)
      if (previous && previous.name === row.name) previous.rows.push(row)
      else items.push({ name: row.name, rows: [row] })
    }
    return { number: index + 1, category, items }
  })
}
