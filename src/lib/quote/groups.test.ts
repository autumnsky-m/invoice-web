import { describe, expect, it } from "vitest"

import type { QuoteItem } from "@/lib/validations/quote"

import {
  editItem,
  itemBlocks,
  groupItems,
  moveGroup,
  moveToGroup,
  normalizeItems,
} from "./groups"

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
  it("다른 구분으로 행을 옮겨도 다음 항목의 첫 행과 자동 연결하지 않는다", () => {
    const input = normalizeItems(items)
    const detail = { ...input[0], id: "added", continuesItem: true }
    const result = moveToGroup(
      [input[0], detail, ...input.slice(1)],
      "added",
      "안내"
    )
    expect(itemBlocks(result).map((rows) => rows.length)).toEqual([
      1, 1, 1, 2, 1, 1,
    ])
  })
  const rows = normalizeItems(items)
  const detail = {
    ...rows[0],
    id: "extra",
    description: "다음 내역",
    manualAmount: 0,
  }
  const linked = editItem(rows, "1", { type: "append", detail })
  const ids = (list: QuoteItem[]) =>
    itemBlocks(list).map((block) => block.map((row) => row.id))
  it("이름이 같아도 독립된 항목을 유지하며 합치기와 분리를 명시적으로 처리한다", () => {
    expect(ids(linked).slice(0, 2)).toEqual([["1", "extra"], ["3"]])
    const merged = editItem(linked, "3", { type: "merge" })
    expect(ids(merged)[0]).toEqual(["1", "extra", "3"])
    const split = editItem(merged, "extra", { type: "split" })
    expect(ids(split).slice(0, 2)).toEqual([["1", "3"], ["extra"]])
    expect(split[2]).toMatchObject({
      manualAmount: 0,
      name: detail.name,
      position: 2,
    })
    expect(editItem(linked, "2", { type: "merge" })).toBe(linked)
    const other = linked.map((row) =>
      row.id === "3" ? { ...row, name: "독립" } : row
    )
    expect(editItem(other, "3", { type: "merge" })).toBe(other)
  })
  it("항목 단위 이동과 내부 순서 변경, 첫 줄 삭제 후 연결을 보존한다", () => {
    const moved = editItem(linked, "1", { type: "move", direction: 1 })
    expect(ids(moved).slice(0, 2)).toEqual([["3"], ["1", "extra"]])
    const changed = editItem(moved, "extra", {
      type: "moveDetail",
      direction: -1,
    })
    expect(ids(changed)[1]).toEqual(["extra", "1"])
    const transferred = moveToGroup(changed, "1", "안내")
    expect(ids(transferred)[3]).toEqual(["extra", "1"])
    const removed = editItem(transferred, "extra", { type: "remove" })
    expect(ids(removed)[3]).toEqual(["1"])
    expect(removed[3]).toMatchObject({
      category: "안내",
      position: 3,
      name: detail.name,
    })
    expect(items[0].category).toBe(" 무대 ")
  })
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
