import { renderToStaticMarkup } from "react-dom/server"
import { expect, it } from "vitest"

import { itemColumns } from "@/lib/quote/item-columns"

import { QuoteItems } from "./quote-items"

it("고객 화면과 PDF의 열 너비 합은 100%이고 내역이 가장 넓다", () => {
  const widths = itemColumns.map(({ width }) => width)
  expect(widths.reduce<number>((sum, width) => sum + width, 0)).toBe(100)
  const widest = itemColumns.filter(
    ({ width }) => width === Math.max(...widths)
  )
  expect(widest.map(({ key }) => key)).toEqual(["description"])
})

it("묶은 항목은 이름만 병합하고 두 내역과 소계는 각 열에 유지한다", () => {
  const row = {
    category: "인건비",
    name: "PM",
    description: "사전 업무 조율 / 협의 등(연구원급)",
    quantity: 1,
    days: 1,
    unitPrice: 300000,
    amount: 300000,
    note: "",
    excluded: false,
  }
  const plan = {
    name: "1안",
    items: [
      row,
      { ...row, continuesItem: true, description: "행사 당일 현장 파견" },
    ],
    amounts: {
      categorySubtotals: [{ category: row.category, amount: 600000 }],
      subtotal: 600000,
      managementFee: 0,
      profit: 60000,
      total: 660000,
    },
  }
  const [table] = renderToStaticMarkup(<QuoteItems plan={plan} />).split(
    "</table>"
  )
  expect(table.match(/scope="col"/g)).toHaveLength(7)
  expect(table).toMatch(/rowspan="2"[^>]*>PM<\/th>/i)
  expect(table).toContain(row.description)
  expect(table).toContain(plan.items[1].description)
  expect(table.match(/₩300,000/g)).toHaveLength(4)
  expect(table).toContain("₩600,000")
  expect(table).toContain("--narrow-width:31%;--width:31%")

  // 저장한 너비가 있으면 그 비율을 쓰고 남는 폭은 내역에 줍니다.
  const custom = renderToStaticMarkup(
    <QuoteItems
      plan={plan}
      columnWidths={{
        name: 180,
        quantity: 50,
        days: 50,
        unitPrice: 140,
        amount: 150,
        note: 70,
      }}
    />
  )
  expect(custom).toContain("--narrow-width:18%;--width:18%")
  // 표가 좁을 때는 단가·금액만 기본 너비를 지키고 그만큼 내역이 좁아집니다.
  expect(custom).toContain("--narrow-width:34%;--width:36%")
  expect(custom).toContain("--narrow-width:15%;--width:14%")
  expect(custom).toContain("--narrow-width:16%;--width:15%")
})
