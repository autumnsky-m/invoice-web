import { describe, expect, it } from "vitest"

import type { QuoteItem } from "@/lib/validations/quote"

import { groupItems, moveGroup, moveToGroup, normalizeItems } from "./groups"

const items: QuoteItem[] = [" 무대 ", "안내", "무대", "안내 ", " ", ""].map(
  (category, position) => ({
    id: String(position + 1),
    category,
    position,
    name: "예시 품목",
    description: "",
    quantity: 1,
    days: 1,
    unitPrice: 100,
    excluded: false,
    note: "",
  })
)

describe("품목 구분과 순서", () => {
  it("공백을 정리하고 처음 나온 구분 순서와 구분 안의 행 순서를 유지한다", () => {
    expect(groupItems([])).toEqual([])
    expect(groupItems(items)).toEqual([
      { category: "무대", rows: [items[0], items[2]] },
      { category: "안내", rows: [items[1], items[3]] },
      { category: "", rows: [items[4], items[5]] },
    ])
  })

  it("원본을 건드리지 않고 같은 구분끼리 모은 뒤 순서값을 다시 매긴다", () => {
    const rows = normalizeItems(items)
    expect(rows.map(({ id, category }) => [id, category])).toEqual([
      ["1", "무대"],
      ["3", "무대"],
      ["2", "안내"],
      ["4", "안내"],
      ["5", ""],
      ["6", ""],
    ])
    expect(rows.map((row) => row.position)).toEqual([0, 1, 2, 3, 4, 5])
    expect(items[0].category).toBe(" 무대 ")
    expect(items[2].position).toBe(2)
  })

  it("구분을 위아래로 옮기면 묶인 행이 함께 이동한다", () => {
    const rows = normalizeItems(items)
    const moved = moveGroup(rows, "안내", -1)
    expect(moved.map((row) => row.id)).toEqual(["2", "4", "1", "3", "5", "6"])
    expect(moveGroup(moved, "안내", 1)).toEqual(rows)
    expect(moveGroup(rows, "무대", -1)).toEqual(rows)
    expect(moveGroup(rows, "", 1)).toEqual(rows)
  })

  it("선택한 행만 대상 구분의 끝으로 옮기고 같은 구분으로 이동하면 순서를 보존한다", () => {
    const rows = normalizeItems(items)
    const moved = normalizeItems(moveToGroup(rows, "4", "무대"))
    expect(moved.map((row) => row.id)).toEqual(["1", "3", "4", "2", "5", "6"])
    expect(moved[2]).toEqual({ ...rows[3], category: "무대", position: 2 })
    expect(moveToGroup(rows, "1", "무대")).toEqual(rows)
    expect(moveToGroup(rows, "없는 행", "무대")).toEqual(rows)
  })
})
