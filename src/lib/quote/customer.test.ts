import { it, expect } from "vitest"
import { body, emptySupplier, sampleQuote } from "../../../tests/quote-fixture"
import { noImages } from "@/lib/supplier-images"
import { calculatePlan } from "./calculate"
import { customerPlan, toCustomerQuote } from "./customer"

it("직접 금액·연결·제외를 반영하고 고객용 항목에는 내부 값을 담지 않는다", () => {
  const data = body(sampleQuote())
  const source = data.plans[0]
  const item = source.items[0]
  const items = [
    item,
    { ...item, continuesItem: true, manualAmount: 100, days: null },
    { ...item, excluded: true },
    { ...item, quantity: null },
    { ...item, manualAmount: 0 },
  ].map((value, position) => ({ ...value, id: crypto.randomUUID(), position }))
  const plan = customerPlan({ ...source, items }, data)
  expect(plan.items.map((i) => i.amount)).toEqual([300, 100, 0, null, 0])
  expect(plan.amounts.total).toBe(440)
  expect(plan.items[1].continuesItem).toBe(true)
  expect(JSON.stringify(plan)).not.toMatch(
    /"id"|manualAmount|itemAmounts|shareToken|supplierImageIds|authorId|alias|position/
  )
})

it("화면 계산값과 안별 총계가 같고 만료일이 끝난 뒤에만 만료로 표시한다", () => {
  const stored = sampleQuote()
  const values = {
    ...stored,
    ...body(stored),
    alias: "내부 별칭",
    roundingUnit: 100,
  }
  const first = values.plans[0]
  values.plans.push({
    ...first,
    id: crypto.randomUUID(),
    name: "추가안",
    items: [],
  })
  const last = new Date("2026-12-31T23:59:59.999+09:00")
  const quote = toCustomerQuote(values, emptySupplier, noImages, last)
  expect(quote.documentNumber).toBe("")
  expect(quote.isExpired).toBe(false)
  expect(quote.expiresOn).toBe("2026-12-31")
  expect(quote.plans.map((p) => p.amounts.total)).toEqual(
    values.plans.map((p) => calculatePlan(p.items, values).total)
  )
  expect(JSON.stringify(quote)).not.toMatch(
    /"id"|alias|내부 별칭|revision|authorId|shareToken|supplierSnapshot|manualAmount|itemAmounts/
  )
  const next = new Date(last.getTime() + 1)
  expect(toCustomerQuote(values, emptySupplier, noImages, next).isExpired).toBe(
    true
  )
})

it("복구한 작성일에 공백만 남으면 빈칸으로 다룬다", () => {
  const quote = toCustomerQuote(
    { ...body(sampleQuote()), issueDate: "   " },
    emptySupplier,
    noImages,
    new Date()
  )
  expect(quote).toMatchObject({
    issueDate: "",
    expiresOn: "",
    isExpired: false,
  })
})

it("작성일이나 유효일수가 없으면 만료일을 추정하지 않는다", () => {
  const values = body(sampleQuote())
  for (const patch of [
    { issueDate: "" },
    { validDays: null },
    { validDays: Number.MAX_SAFE_INTEGER },
  ]) {
    const quote = toCustomerQuote(
      { ...values, ...patch },
      emptySupplier,
      noImages,
      new Date()
    )
    expect(quote).toMatchObject({ expiresOn: "", isExpired: false })
  }
})
