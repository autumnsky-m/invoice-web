import { randomUUID } from "node:crypto"
import fs from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { quoteFormSchema, type QuoteItem } from "@/lib/validations/quote"

import { createQuoteStore } from "./store"

let dir: string
let store: ReturnType<typeof createQuoteStore>
let now: Date
const notFound = { kind: "notFound" }

beforeEach(async () => {
  dir = await fs.mkdtemp(join(tmpdir(), "quote-customer-test-"))
  now = new Date("2026-12-31T14:59:59.999Z")
  store = createQuoteStore({ dir, now: () => now })
})

afterEach(async () => {
  vi.restoreAllMocks()
  await fs.rm(join(dir, "store.json"), { force: true })
  await fs.rmdir(dir)
})

function row(values: Partial<QuoteItem> = {}): QuoteItem {
  return {
    id: randomUUID(),
    position: 0,
    category: "진행",
    name: "인력",
    description: "운영",
    quantity: 2,
    days: 1.5,
    unitPrice: 1000,
    excluded: false,
    note: "",
    ...values,
  }
}

async function publish(title = "가상 행사", multiple = false) {
  const quote = await store.createQuote()
  const supplier = {
    ...(await store.getSupplier()),
    companyName: title + " 공급자",
  }
  await store.saveSupplier(supplier)
  await store.setAlias(quote.id, "운영자 전용")
  const values = quoteFormSchema.parse(quote)
  const items = [
    row(),
    row({
      continuesItem: true,
      description: "세부 진행",
      manualAmount: 1500,
      note: "협의",
    }),
    row({ category: "제작", name: "설치", excluded: true }),
    row({ category: "제작", name: "협의 중", quantity: null }),
    row({ category: "제작", name: "무상", manualAmount: 0 }),
  ].map((item, position) => ({ ...item, position }))
  values.plans[0].items = items
  if (multiple)
    values.plans.push({
      id: randomUUID(),
      position: 1,
      name: "다른 안",
      items: [row({ unitPrice: 2000 })],
    })
  const input = {
    ...values,
    title,
    clientName: title + " 기관",
    validDays: 0,
    managementRate: 0.1,
  }
  const issued = await store.publish(quote.id, input)
  if (!issued.ok || !issued.shareToken) throw new Error("발행 실패")
  return { id: quote.id, token: issued.shareToken, input, supplier }
}

describe("고객 공유 링크", () => {
  it.each([
    "",
    "demo",
    "single",
    "error",
    "expired",
    randomUUID(),
    "A".repeat(48),
    "g".repeat(48),
    "a".repeat(47),
    "a".repeat(49),
    "a".repeat(48) + " ",
  ])("형식 오류 %s는 저장소를 읽지 않는다", async (token) => {
    const read = vi.spyOn(fs, "readFile")
    expect(await store.getCustomerQuote(token)).toEqual(notFound)
    expect(read).not.toHaveBeenCalled()
  })

  it("한 글자 다른 링크·발행 취소·휴지통·복원은 모두 같은 결과이고 같은 링크로 재발행본을 연다", async () => {
    const { id, token, input } = await publish()
    const different = token.slice(0, -1) + (token.endsWith("0") ? "1" : "0")
    expect(await store.getCustomerQuote(different)).toEqual(notFound)
    expect((await store.getCustomerQuote(token)).kind).toBe("ok")
    await store.unpublish(id)
    expect(await store.getCustomerQuote(token)).toEqual(notFound)
    const moved = await store.moveToTrash({ kind: "quote", id })
    if (!moved.ok) throw new Error("이동 실패")
    expect(await store.getCustomerQuote(token)).toEqual(notFound)
    await store.restore({ kind: "batch", batchId: moved.batchId, count: 1 })
    expect(await store.getCustomerQuote(token)).toEqual(notFound)
    await store.publish(id, { ...input, title: "수정 행사" })
    expect(await store.getCustomerQuote(token)).toMatchObject({
      kind: "ok",
      quote: { title: "수정 행사" },
    })
  })

  it("두 견적의 광고주·공급자를 분리하고 재발행할 때만 새 공급자를 반영한다", async () => {
    const a = await publish("첫 행사")
    const b = await publish("다음 행사")
    const first = await store.getCustomerQuote(a.token)
    expect(first).toMatchObject({
      kind: "ok",
      quote: { supplier: a.supplier, clientName: a.input.clientName },
    })
    expect(JSON.stringify(first)).not.toContain(b.input.title)
    expect(await store.getCustomerQuote(b.token)).toMatchObject({
      kind: "ok",
      quote: { supplier: b.supplier, clientName: b.input.clientName },
    })
    await store.unpublish(a.id)
    await store.publish(a.id, a.input)
    expect(await store.getCustomerQuote(a.token)).toMatchObject({
      kind: "ok",
      quote: { supplier: b.supplier },
    })
  })

  it("고객용 응답에는 안·행의 내부 ID, 운영자 정보, 토큰, 직접 입력 이력이 없다", async () => {
    const { id, token, input, supplier } = await publish("첫 행사", true)
    const result = await store.getCustomerQuote(token)
    if (result.kind !== "ok") throw new Error("조회 실패")
    const { quote } = result
    expect(Object.keys(quote).sort()).toEqual(
      [
        "documentNumber",
        "title",
        "clientName",
        "eventPeriod",
        "venue",
        "paymentTerms",
        "issueDate",
        "validDays",
        "expiresOn",
        "isExpired",
        "managementRate",
        "profitRate",
        "notice",
        "supplier",
        "plans",
      ].sort()
    )
    expect(quote.supplier).toEqual(supplier)
    for (const plan of quote.plans) {
      expect(Object.keys(plan).sort()).toEqual(["amounts", "items", "name"])
      expect(Object.keys(plan.amounts).sort()).toEqual([
        "categorySubtotals",
        "managementFee",
        "profit",
        "subtotal",
        "total",
      ])
      for (const item of plan.items)
        expect(Object.keys(item).sort()).toEqual([
          "amount",
          "category",
          "continuesItem",
          "days",
          "description",
          "excluded",
          "name",
          "note",
          "quantity",
          "unitPrice",
        ])
    }
    for (const internal of [
      id,
      token,
      "운영자 전용",
      "local-operator",
      ...input.plans.flatMap((p) => [p.id, ...p.items.map((i) => i.id)]),
    ])
      expect(JSON.stringify(result)).not.toContain(internal)
  })

  it("연결된 세부 내역과 직접 금액, 합계 제외, 빈 수량, 0원 및 안별 총계를 보존한다", async () => {
    const { token } = await publish("비교", true)
    const result = await store.getCustomerQuote(token)
    if (result.kind !== "ok") throw new Error("조회 실패")
    const [first, second] = result.quote.plans
    expect(first.items.map((i) => i.amount)).toEqual([3000, 1500, 0, null, 0])
    expect(first.items[1]).toMatchObject({
      continuesItem: true,
      note: "협의",
      unitPrice: 1000,
    })
    expect(first.items[2].excluded).toBe(true)
    expect(first.amounts).toEqual({
      categorySubtotals: [
        { category: "진행", amount: 4500 },
        { category: "제작", amount: 0 },
      ],
      subtotal: 4500,
      managementFee: 450,
      profit: 495,
      total: 5445,
    })
    expect(second.name).toBe("다른 안")
    expect(second.amounts.total).toBe(7260)
  })

  it("만료일이 지나도 표시만 바뀌고 견적 내용과 작성일은 그대로다", async () => {
    const { token } = await publish()
    const current = await store.getCustomerQuote(token)
    if (current.kind !== "ok") throw new Error("조회 실패")
    expect(current.quote).toMatchObject({
      isExpired: false,
      expiresOn: "2026-12-31",
    })
    now = new Date("2026-12-31T15:00:00Z")
    expect(await store.getCustomerQuote(token)).toEqual({
      kind: "ok",
      quote: { ...current.quote, isExpired: true },
    })
  })

  it("저장소가 손상되면 안전한 오류만 반환하고 복구 후 재조회한다", async () => {
    const { token } = await publish()
    const file = join(dir, "store.json")
    const saved = await fs.readFile(file)
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    await fs.writeFile(file, "잘못된 저장값")
    expect(await store.getCustomerQuote("demo")).toEqual(notFound)
    expect(log).not.toHaveBeenCalled()
    expect(await store.getCustomerQuote(token)).toEqual({ kind: "error" })
    expect(log.mock.calls).toEqual([
      ["고객 견적서 조회 실패", token.slice(0, 4)],
    ])
    await fs.writeFile(file, saved)
    expect((await store.getCustomerQuote(token)).kind).toBe("ok")
  })
})
