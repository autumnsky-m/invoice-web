import { groupItems as groupByCategory, itemBlocks } from "./groups"

// 구분을 모은 뒤 그 안에서 직접 연결된 항목만 한 번 표시합니다.
export function groupItems<
  T extends { category: string; name: string; continuesItem?: boolean },
>(rows: T[]) {
  return groupByCategory(rows).map(({ category, rows }, index) => {
    const items = itemBlocks(rows).map((rows) => ({ name: rows[0].name, rows }))
    return { number: index + 1, category, items }
  })
}
