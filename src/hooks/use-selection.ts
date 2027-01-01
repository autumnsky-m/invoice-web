import { useState } from "react"

/**
 * 지금 보이는 항목에서 선택된 것을 구합니다. 상위 항목(폴더)을 고르면 그 안의
 * 항목도 함께 처리되므로 선택된 것으로 세고, 따로 뺄 수 없게 잠급니다(covered).
 */
export function pickSelection<T>(
  items: readonly T[],
  keys: ReadonlySet<string> | null,
  keyOf: (item: T) => string,
  canSelect: (item: T) => boolean,
  parentKeyOf?: (item: T) => string | undefined
) {
  const selectable = items.filter(canSelect)
  const chosen = new Set(selectable.map(keyOf).filter((key) => keys?.has(key)))
  const isCovered = (item: T) => {
    const parent = parentKeyOf?.(item)
    return parent !== undefined && chosen.has(parent)
  }
  const picked = selectable.filter(
    (item) => chosen.has(keyOf(item)) || isCovered(item)
  )
  return { selectable, picked, isCovered }
}

/**
 * 목록의 다중 선택 상태입니다. items는 지금 화면에 보이는 항목이며, 검색이나 탭
 * 때문에 보이지 않는 항목은 작업 대상에서 빠지고 다시 보이면 체크된 상태입니다.
 */
export function useSelection<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
  canSelect: (item: T) => boolean = () => true,
  parentKeyOf?: (item: T) => string | undefined
) {
  // null이면 선택 모드가 아닙니다.
  const [keys, setKeys] = useState<ReadonlySet<string> | null>(null)
  const { selectable, picked, isCovered } = pickSelection(
    items,
    keys,
    keyOf,
    canSelect,
    parentKeyOf
  )
  const allSelected =
    selectable.length > 0 && picked.length === selectable.length

  return {
    active: keys !== null,
    total: items.length,
    selectable: selectable.length,
    picked,
    covered: picked.filter(isCovered).length,
    allSelected,
    canSelect,
    isCovered,
    isSelected: (item: T) =>
      canSelect(item) && (!!keys?.has(keyOf(item)) || isCovered(item)),
    toggle(item: T) {
      setKeys((previous) => {
        const next = new Set(previous)
        if (!next.delete(keyOf(item))) next.add(keyOf(item))
        return next
      })
    },
    toggleAll() {
      setKeys((previous) => {
        const next = new Set(previous)
        for (const item of selectable) {
          if (allSelected) next.delete(keyOf(item))
          else next.add(keyOf(item))
        }
        return next
      })
    },
    start: () => setKeys(new Set()),
    stop: () => setKeys(null),
  }
}

export type Selection<T> = ReturnType<typeof useSelection<T>>

/** 항목 하나를 그리는 컴포넌트에 필요한 부분 */
export type SelectionControl<T> = Pick<
  Selection<T>,
  "active" | "canSelect" | "isCovered" | "isSelected" | "toggle"
>
