import { beforeEach, expect, it, vi } from "vitest"
import { sampleQuote, body, emptySupplier } from "../../../tests/quote-fixture"
import { listRow, pages, parseQuote } from "./rows"
import { quoteStore } from "./store"

const { rpc, supplier } = vi.hoisted(() => ({
  rpc: vi.fn(),
  supplier: vi.fn(),
}))
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseClient: async () => ({ rpc }),
}))
vi.mock("./supplier", () => ({
  currentSupplier: supplier,
  getSupplierState: supplier,
  getSupplier: vi.fn(),
  getSupplierSettings: vi.fn(),
  saveSupplier: vi.fn(),
}))
vi.mock("./images", () => ({ readImages: vi.fn(), pruneImages: vi.fn() }))
const quote = sampleQuote()
const values = body(quote)
beforeEach(() => {
  vi.clearAllMocks()
  supplier.mockResolvedValue({
    supplier: { ...emptySupplier, companyName: "공급자" },
    images: { logo: null, seal: null },
    supplierRevision: 3,
  })
})
it("새 견적으로 저장할 때 원본과 겹치지 않는 식별자로 보낸다", async () => {
  const id = crypto.randomUUID()
  rpc.mockResolvedValueOnce({ data: { ok: true, id }, error: null })
  expect(await quoteStore.createCopy(values)).toEqual({ ok: true, id })
  expect(rpc).toHaveBeenCalledWith("create_quote_copy", expect.anything())
  const [plan] = rpc.mock.calls[0][1].p_body.plans
  expect(plan.id).not.toBe(values.plans[0].id)
  expect(plan.items[0].id).not.toBe(values.plans[0].items[0].id)
  expect(plan.items[0]).toMatchObject({ name: "진행", quantity: 2, days: 1.5 })
  expect(values.plans[0].id).toBe(quote.plans[0].id)
})

it("필수 칸이 비었거나 저장이 거절되면 새 견적을 만들었다고 답하지 않는다", async () => {
  const invalid = await quoteStore.createCopy({ ...values, title: "" })
  expect(invalid).toMatchObject({ ok: false, reason: "missing" })
  expect(rpc).not.toHaveBeenCalled()
  rpc.mockResolvedValueOnce({
    data: { ok: false, reason: "invalid" },
    error: null,
  })
  expect(await quoteStore.createCopy(values)).toEqual({
    ok: false,
    reason: "failed",
  })
})

it("별칭 저장은 알고 있던 값을 함께 보내고 충돌을 그대로 알린다", async () => {
  const conflict = { ok: false, reason: "alias_conflict", alias: "상대 값" }
  rpc.mockResolvedValueOnce({ data: conflict, error: null })
  expect(await quoteStore.setAlias(quote.id, " 내 값 ", "옛 값")).toEqual(
    conflict
  )
  expect(rpc).toHaveBeenCalledWith("change_quote_alias", {
    p_id: quote.id,
    p_alias: "내 값",
    p_expected: "옛 값",
  })
  rpc.mockResolvedValueOnce({
    data: { ok: false, reason: "not_found" },
    error: null,
  })
  expect(await quoteStore.setAlias(quote.id, "내 값", "")).toEqual({
    ok: false,
    reason: "failed",
  })
})

it("긴 목록은 마지막 페이지까지 빠짐없이 읽는다", async () => {
  const all = Array.from({ length: 205 }, (_, i) => i)
  expect(
    await pages(async (from, to) => ({
      data: all.slice(from, to + 1),
      error: null,
    }))
  ).toEqual(all)
})
it("페이지 요청 도중 실패하면 불완전한 목록을 내보내지 않는다", async () => {
  await expect(
    pages(async () => ({ data: null, error: true }))
  ).rejects.toThrow()
})
it("작성자 ID 없이 데이터베이스 시각과 버전을 읽는다", () => {
  const result = parseQuote({
    ...quote,
    updatedAt: "2026-12-24T10:00:00.001123+09:00",
    supplierImageIds: null,
  })
  expect(result).toMatchObject({
    updatedAt: "2026-12-24T01:00:00.001Z",
    revision: 1,
    authorId: null,
  })
})
it("첫 안의 직접 금액과 제외, 복제·별칭을 프로젝트와 휴지통에서 같은 기준으로 계산한다", () => {
  const item = values.plans[0].items[0]
  const row = listRow({
    ...quote,
    alias: "초안",
    isCopy: true,
    items: [
      item,
      { ...item, manualAmount: 400, position: 1 },
      { ...item, manualAmount: 123, excluded: true, position: 2 },
    ],
  })
  expect(row).toMatchObject({ total: 770, alias: "초안", isCopy: true })
  expect(row).not.toHaveProperty("authorId")
})
it("필수 입력과 전체 안을 확인한 후에만 저장한다", async () => {
  const invalid = {
    ...values,
    title: "",
    clientName: "",
    issueDate: "",
    validDays: null,
    managementRate: null,
    profitRate: null,
    roundingUnit: null,
  }
  expect(await quoteStore.saveQuote(quote.id, invalid, 1)).toMatchObject({
    ok: false,
    fields: expect.any(Array),
  })
  expect(
    await quoteStore.publish(
      quote.id,
      {
        ...values,
        plans: [...values.plans, { ...values.plans[0], items: [] }],
      },
      1,
      3
    )
  ).toMatchObject({ ok: false, reason: "missing" })
  expect(rpc).not.toHaveBeenCalled()
})
it("저장 시 버전·입력값만 보내고 수정 시각을 표준화한다", async () => {
  rpc.mockResolvedValueOnce({
    data: { ok: true, revision: 2, updatedAt: "2026-12-24T10:00:00+09:00" },
  })
  expect(
    await quoteStore.saveQuote(quote.id, { ...quote, ...values }, 1)
  ).toEqual({ ok: true, revision: 2, updatedAt: "2026-12-24T01:00:00.000Z" })
  const [name, args] = rpc.mock.calls[0]
  expect(name).toBe("save_quote")
  expect(args.p_revision).toBe(1)
  expect(args.p_body).not.toHaveProperty("status")
  expect(args.p_body).not.toHaveProperty("authorId")
})
it.each(["not_found", "quote_conflict"])(
  "이미 이동되거나 변경된 견적은 자동으로 다시 저장하지 않는다 (%s)",
  async (reason) => {
    rpc.mockResolvedValueOnce({ data: { ok: false, reason } })
    expect(await quoteStore.saveQuote(quote.id, values, 1)).toEqual({
      ok: false,
      reason: "quote_conflict",
    })
    expect(rpc).toHaveBeenCalledTimes(1)
  }
)
it("확인 전 공급자 버전이 바뀌면 발행하지 않고 새 정보를 돌려준다", async () => {
  expect(await quoteStore.publish(quote.id, values, 1, 2)).toMatchObject({
    ok: false,
    reason: "supplier_conflict",
    latest: { supplierRevision: 3 },
  })
  expect(rpc).not.toHaveBeenCalled()
})
it("트랜잭션 중 공급자 변경도 재시도 없이 최신 정보를 불러온다", async () => {
  rpc.mockResolvedValueOnce({
    data: { ok: false, reason: "supplier_conflict" },
  })
  expect(await quoteStore.publish(quote.id, values, 1, 3)).toMatchObject({
    ok: false,
    reason: "supplier_conflict",
  })
  expect(rpc).toHaveBeenCalledExactlyOnceWith(
    "publish_quote",
    expect.objectContaining({ p_revision: 1, p_supplier_revision: 3 })
  )
  expect(supplier).toHaveBeenCalledTimes(2)
})
it("발행 취소도 작성 버전을 보낸다", async () => {
  rpc.mockResolvedValueOnce({ data: { ok: false, reason: "quote_conflict" } })
  expect(await quoteStore.unpublish(quote.id, 5)).toEqual({
    ok: false,
    reason: "quote_conflict",
  })
  expect(rpc).toHaveBeenCalledWith("unpublish_quote", {
    p_id: quote.id,
    p_revision: 5,
  })
})
