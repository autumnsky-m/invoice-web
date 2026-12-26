import { expect, it } from "vitest"

import { emptySupplier } from "../../../tests/quote-fixture"
import { mergeSupplier } from "./supplier-merge"

const base = { ...emptySupplier, companyName: "회사", phone: "1", fax: "2" }

it("직접 고친 칸만 내 값으로 남긴다", () => {
  const mine = { ...base, phone: "10" }
  const latest = { ...base, fax: "20" }
  expect(mergeSupplier(base, mine, latest)).toEqual({
    edited: ["phone"],
    overlap: [],
  })
})

it("양쪽이 다르게 바꾼 칸은 덮인다고 알린다", () => {
  const mine = { ...base, phone: "10", companyName: "내 회사" }
  const latest = { ...base, phone: "11", companyName: "내 회사" }
  expect(mergeSupplier(base, mine, latest)).toEqual({
    edited: ["companyName", "phone"],
    overlap: ["phone"],
  })
})
