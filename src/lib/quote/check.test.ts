import { assert, describe, expect, it } from "vitest"

import type {
  QuoteFormValues,
  QuoteItem,
  Supplier,
} from "@/lib/validations/quote"

import { checkForPublish, checkForSave } from "./check"

const supplier: Supplier = {
  companyName: "예시 회사",
  representative: "",
  businessNumber: "",
  address: "",
  businessType: "",
  businessItem: "",
  phone: "",
  fax: "",
}

const row: QuoteItem = {
  id: "a",
  position: 0,
  category: "제작",
  name: "안내판",
  description: "",
  quantity: null,
  days: null,
  unitPrice: null,
  note: "",
  excluded: false,
}
const plan = { id: "one", position: 0, name: "기본안", items: [row] }
const values: QuoteFormValues = {
  title: "가상 행사",
  clientName: "예시 기관",
  issueDate: "2026-12-22",
  validDays: 0,
  eventPeriod: "",
  venue: "",
  paymentTerms: "",
  notice: "",
  managementRate: 0,
  profitRate: 0,
  roundingUnit: 1,
  columnWidths: null,
  plans: [plan],
}

describe("저장·발행 공용 검사", () => {
  it("직접 입력한 0원과 연결된 내역은 수량, 일수, 단가 없이도 저장하고 발행한다", () => {
    const input = {
      ...values,
      plans: [
        {
          ...plan,
          items: [
            row,
            {
              ...row,
              id: "b",
              position: 1,
              continuesItem: true,
              manualAmount: 0,
            },
          ],
        },
      ],
    }
    expect(checkForSave(input)).toEqual({ ok: true })
    expect(checkForPublish(input, supplier)).toEqual({ ok: true })
  })
  it("다른 구분·이름이나 첫 행의 잘못된 연결을 거절한다", () => {
    for (const items of [
      [{ ...row, continuesItem: true }],
      [row, { ...row, category: "예시", continuesItem: true }],
      [row, { ...row, name: "이름 변경", continuesItem: true }],
    ]) {
      const input = { ...values, plans: [{ ...plan, items }] }
      expect(checkForSave(input).ok).toBe(false)
      expect(checkForPublish(input, supplier).ok).toBe(false)
    }
  })
  it("직접 입력 금액은 합계 제외 행도 검사하고 연결한 빈 항목명은 한 번만 안내한다", () => {
    const input = {
      ...values,
      plans: [
        {
          ...plan,
          items: [
            { ...row, name: "" },
            {
              ...row,
              name: "",
              id: "b",
              continuesItem: true,
              excluded: true,
              manualAmount: -2,
            },
          ],
        },
      ],
    }
    expect(checkForSave(input)).toMatchObject({
      ok: false,
      fields: [{ path: "plans.0.items.1.manualAmount" }],
    })
    expect(checkForPublish(input, supplier)).toMatchObject({
      ok: false,
      fields: [
        { path: "plans.0.items.0.name" },
        { path: "plans.0.items.1.manualAmount" },
      ],
    })
  })
  it("0과 선택 칸의 빈 값은 저장과 발행을 모두 허용한다", () => {
    expect(checkForSave(values)).toEqual({ ok: true })
    expect(checkForPublish(values, supplier)).toEqual({ ok: true })
    expect(
      checkForPublish(
        {
          ...values,
          managementRate: 0.9999,
          profitRate: 0.1025,
          plans: [
            {
              ...plan,
              items: [{ ...row, quantity: 0, days: 1.25, unitPrice: 0 }],
            },
          ],
        },
        supplier
      )
    ).toEqual({ ok: true })
  })

  it("빈칸과 공백으로만 채운 필수 7칸을 화면 순서로 한 번씩 알린다", () => {
    expect(
      checkForSave({
        ...values,
        title: " ",
        clientName: "\t",
        issueDate: "",
        validDays: null,
        managementRate: null,
        profitRate: null,
        roundingUnit: null,
      })
    ).toEqual({
      ok: false,
      reason: "missing",
      fields: [
        { path: "title", label: "행사명" },
        { path: "clientName", label: "광고주" },
        { path: "issueDate", label: "작성일" },
        { path: "validDays", label: "유효일수" },
        { path: "managementRate", label: "관리비율" },
        { path: "profitRate", label: "기업이윤율" },
        { path: "roundingUnit", label: "절사 단위" },
      ],
    })
  })

  it.each([
    ["issueDate", "2026-02-29"],
    ["issueDate", "10000-01-01"],
    ["validDays", -1],
    ["validDays", 1.5],
    ["managementRate", -0.1],
    ["managementRate", 1],
    ["managementRate", 0.12345],
    ["profitRate", -0.01],
    ["profitRate", 1.1],
    ["profitRate", 0.10251],
    ["roundingUnit", 0],
    ["roundingUnit", 1.1],
  ] as const)("%s의 범위를 벗어난 %s는 거절한다", (path, value) => {
    const input = { ...values, [path]: value }
    const result = checkForSave(input)
    expect(result).toEqual({
      ok: false,
      reason: "invalid",
      fields: [
        { path, label: expect.any(String), message: expect.any(String) },
      ],
    })
    expect(checkForPublish(input, supplier)).toEqual(result)
  })

  it("다른 안과 합계 제외 행도 음수·소수 오류를 모두 확인한다", () => {
    const items = [
      { ...row, quantity: -1, days: -1, unitPrice: -1, excluded: true },
      {
        ...row,
        id: "b",
        position: 1,
        quantity: 0.001,
        days: 1.001,
        unitPrice: 1.5,
      },
    ]
    const input = {
      ...values,
      title: "",
      plans: [plan, { ...plan, name: "추가안", id: "two", position: 1, items }],
    }
    const result = checkForSave(input)
    assert(!result.ok && result.reason === "invalid")
    expect(result.fields.map((field) => field.label)).toEqual([
      "행사명",
      "추가안 1행 수량",
      "추가안 1행 일수",
      "추가안 1행 단가",
      "추가안 2행 수량",
      "추가안 2행 일수",
      "추가안 2행 단가",
    ])
    expect(checkForPublish(input, supplier)).toEqual(result)
  })

  it("한 행의 계산 금액이 너무 크면 그 행의 수량으로 안내한다", () => {
    const items = [
      row,
      {
        ...row,
        id: "b",
        position: 1,
        quantity: 10_000,
        days: 10_000,
        unitPrice: 100_000_000,
      },
    ]
    const input = { ...values, plans: [{ ...plan, items }] }
    const result = checkForSave(input)
    expect(result).toEqual({
      ok: false,
      reason: "invalid",
      fields: [
        {
          path: "plans.0.items.1.quantity",
          label: "기본안 2행 금액",
          message: expect.stringContaining("금액"),
        },
      ],
    })
    expect(checkForPublish(input, supplier)).toEqual(result)
  })

  it("각 숫자는 유효해도 합계 또는 이윤을 더한 총계가 너무 크면 거절한다", () => {
    const item = {
      ...row,
      quantity: 1,
      days: 1,
      unitPrice: Number.MAX_SAFE_INTEGER,
    }
    for (const input of [
      {
        ...values,
        plans: [{ ...plan, items: [item, { ...item, id: "b", position: 1 }] }],
      },
      { ...values, profitRate: 0.1, plans: [{ ...plan, items: [item] }] },
    ]) {
      expect(checkForSave(input)).toMatchObject({
        ok: false,
        reason: "invalid",
        fields: [
          {
            path: "plans.0.items",
            label: "기본안 합계",
            message: expect.stringContaining("금액"),
          },
        ],
      })
      expect(checkForPublish(input, supplier)).toEqual(checkForSave(input))
    }
  })

  it("다른 행에 입력 오류가 있어도 나머지 합계가 한도를 초과하면 함께 안내한다", () => {
    const item = {
      ...row,
      quantity: 1,
      days: 1,
      unitPrice: Number.MAX_SAFE_INTEGER,
    }
    const items = [
      item,
      { ...item, id: "b", position: 1 },
      { ...row, id: "c", position: 2, days: -1 },
    ]
    const result = checkForSave({ ...values, plans: [{ ...plan, items }] })
    assert(!result.ok && result.reason === "invalid")
    expect(result.fields.map((field) => field.label)).toEqual([
      "기본안 3행 일수",
      "기본안 합계",
    ])
  })

  it("발행할 때만 빈 안과 모든 품목의 구분·항목, 법인명을 확인한다", () => {
    const input = {
      ...values,
      plans: [
        { ...plan, items: [] },
        {
          ...plan,
          id: "two",
          name: "선택안",
          position: 1,
          items: [
            { ...row, category: " ", name: "" },
            { ...row, id: "b", position: 1, name: " ", excluded: true },
          ],
        },
      ],
    }
    expect(checkForSave(input)).toEqual({ ok: true })
    const result = checkForPublish(input, { ...supplier, companyName: " " })
    assert(!result.ok && result.reason === "missing")
    expect(result.fields).toEqual([
      { path: "plans.0.items", label: "기본안 품목" },
      { path: "plans.1.items.0.category", label: "선택안 1행 구분" },
      { path: "plans.1.items.0.name", label: "선택안 1행 항목" },
      { path: "plans.1.items.1.name", label: "선택안 2행 항목" },
      { path: "supplier.companyName", label: "공급자 법인명" },
    ])
  })
})
