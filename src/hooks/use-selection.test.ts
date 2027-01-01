import { describe, expect, it } from "vitest"

import { pickSelection } from "./use-selection"

const items = [
  { key: "folder" },
  { key: "inside", parent: "folder" },
  { key: "outside" },
  { key: "blocked", blocked: true },
]
const pick = (keys: string[], visible = items) =>
  pickSelection(
    visible,
    new Set(keys),
    (item) => item.key,
    (item) => !("blocked" in item),
    (item) => item.parent
  )

describe("pickSelection", () => {
  it("폴더를 고르면 그 안의 항목도 선택하고 잠급니다", () => {
    const { picked, isCovered } = pick(["folder"])
    expect(picked.map((item) => item.key)).toEqual(["folder", "inside"])
    expect(isCovered(items[1])).toBe(true)
    expect(isCovered(items[2])).toBe(false)
  })

  it("폴더를 풀면 따로 고른 항목만 남습니다", () => {
    expect(pick(["inside"]).picked.map((item) => item.key)).toEqual(["inside"])
    expect(pick([]).picked).toEqual([])
  })

  it("보이지 않거나 고를 수 없는 항목은 대상이 아닙니다", () => {
    const narrowed = pick(["folder", "outside", "blocked"], items.slice(1))
    expect(narrowed.picked.map((item) => item.key)).toEqual(["outside"])
    expect(narrowed.isCovered(items[1])).toBe(false)
  })
})
