import { describe, expect, it } from "vitest"

import { groupItems } from "./group-items"

const first = { category: " 운영 ", name: "안내", description: "오전" }
const second = { category: "제작", name: "안내", description: "현수막" }
const third = {
  continuesItem: true,
  category: "운영",
  name: "안내",
  description: "오후",
}
const fourth = { category: "운영", name: "정리", description: "마감" }

describe("고객 견적서의 구분과 항목", () => {
  it("같은 구분을 처음 나온 위치에 모으고 1부터 번호를 붙인다", () => {
    const rows = [first, second, third]
    expect(groupItems(rows)).toEqual([
      {
        number: 1,
        category: "운영",
        items: [{ name: "안내", rows: [first, third] }],
      },
      {
        number: 2,
        category: "제작",
        items: [{ name: "안내", rows: [second] }],
      },
    ])
    expect(rows).toEqual([first, second, third])
  })
  it("한 구분 안에서 직접 연결한 내역만 묶는다", () => {
    expect(groupItems([first, third, fourth, first])[0].items).toEqual([
      { name: "안내", rows: [first, third] },
      { name: "정리", rows: [fourth] },
      { name: "안내", rows: [first] },
    ])
  })
  it("구분과 달리 항목에 입력한 공백은 보존한다", () => {
    expect(groupItems([first, first])[0].items).toHaveLength(2)
    const spaced = { ...third, continuesItem: false, name: "안내 " }
    expect(
      groupItems([first, spaced])[0].items.map((item) => item.name)
    ).toEqual(["안내", "안내 "])
  })
  it("빈 목록에는 번호나 항목이 생기지 않는다", () => {
    expect(groupItems([])).toEqual([])
  })
})
