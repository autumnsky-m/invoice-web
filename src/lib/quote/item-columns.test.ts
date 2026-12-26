import { expect, it } from "vitest"

import { columnWidthsSchema } from "@/lib/validations/quote"

import {
  columnMinimums,
  descriptionMinimum,
  descriptionWidth,
  fitColumnWidths,
  itemColumns,
  raiseToPixels,
  resizeColumn,
  resolveItemColumns,
} from "./item-columns"

const widths = {
  name: 110,
  quantity: 60,
  days: 60,
  unitPrice: 150,
  amount: 160,
  note: 150,
}

it("저장한 너비가 없으면 기본값을, 있으면 내역에 남는 폭을 배정한다", () => {
  expect(resolveItemColumns(null)).toEqual(itemColumns)
  const columns = resolveItemColumns({ ...widths, note: 70 })
  expect(columns.map(({ width }) => width)).toEqual([11, 39, 6, 6, 15, 16, 7])
})

it("한 열을 바꾼 만큼 내역이 흡수하고 최소값에서 멈춘다", () => {
  const wider = resizeColumn(widths, "name", 40)
  expect(wider).toEqual({ ...widths, name: 150 })
  expect(descriptionWidth(wider)).toBe(descriptionWidth(widths) - 40)
  expect(resizeColumn(widths, "amount", -500).amount).toBe(
    columnMinimums.amount
  )
  // 내역의 최소값보다 많이는 넓히지 않는다.
  const widest = resizeColumn(widths, "note", 900)
  expect(descriptionWidth(widest)).toBe(descriptionMinimum)
  expect(resizeColumn(widths, "days", 10.4).days).toBe(70)
})

it("좁은 화면에서는 금액 열의 최소 픽셀만큼 비율을 올린다", () => {
  expect(raiseToPixels(widths, { amount: 120 }, 1000)).toEqual(widths)
  const narrow = raiseToPixels(widths, { amount: 120 }, 600)
  expect(narrow).toEqual({ ...widths, amount: 200 })
  // 끌어 좁힐 때도 같은 하한에서 멈춘다.
  expect(resizeColumn(narrow, "amount", -100, 200).amount).toBe(200)
})

it("금액 열을 올려 내역이 모자라면 다른 열에서 돌려받는다", () => {
  const full = {
    name: 90,
    quantity: 50,
    days: 50,
    unitPrice: 120,
    amount: 130,
    note: 360,
  }
  const raised = raiseToPixels(full, { unitPrice: 104, amount: 120 }, 792)
  expect(columnWidthsSchema.safeParse(raised).success).toBe(true)
  expect(raised.unitPrice).toBe(132)
  expect(raised.amount).toBe(152)
  // 그 상태에서 넓히려 해도 좁아지지 않는다.
  expect(resizeColumn(raised, "name", 10).name).toBe(raised.name)
})

it("화면 폭을 비율로 바꾸면서 최소값을 지킨다", () => {
  const fitted = fitColumnWidths({
    name: 112,
    description: 220,
    quantity: 60,
    days: 60,
    unitPrice: 104,
    amount: 120,
    note: 116,
  })
  expect(columnWidthsSchema.safeParse(fitted).success).toBe(true)
  expect(fitted.name).toBe(141)
  const narrow = fitColumnWidths({
    name: 300,
    description: 10,
    quantity: 1,
    days: 1,
    unitPrice: 200,
    amount: 200,
    note: 200,
  })
  expect(columnWidthsSchema.safeParse(narrow).success).toBe(true)
  expect(descriptionWidth(narrow)).toBeGreaterThanOrEqual(descriptionMinimum)
})

it("최소값과 내역의 여유를 벗어난 너비와 소수는 거절한다", () => {
  expect(columnWidthsSchema.safeParse(widths).success).toBe(true)
  for (const invalid of [
    { ...widths, amount: columnMinimums.amount - 1 },
    { ...widths, name: 500 },
    { ...widths, days: 60.5 },
    { ...widths, description: 300 },
    { name: 110 },
  ])
    expect(columnWidthsSchema.safeParse(invalid).success).toBe(false)
})
