import { afterEach, expect, it, vi } from "vitest"
import { body, sampleQuote, emptySupplier } from "../../../tests/quote-fixture"
import { getCustomerQuote } from "./customer"
const { rpc, images } = vi.hoisted(() => ({ rpc: vi.fn(), images: vi.fn() }))
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }))
vi.mock("./images", () => ({ readImages: images }))
const token = "a".repeat(48)
const data = {
  ...body(sampleQuote()),
  documentNumber: "issued",
  supplierSnapshot: emptySupplier,
  supplierImageIds: { logo: null, seal: null },
}
afterEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.useRealTimers()
})
it("잘못된 형식은 조회하지 않고 취소·휴지통·잘못된 토큰은 같은 결과를 낸다", async () => {
  expect(await getCustomerQuote("short")).toEqual({ kind: "notFound" })
  expect(rpc).not.toHaveBeenCalled()
  rpc.mockResolvedValueOnce({ data: null })
  expect(await getCustomerQuote(token)).toEqual({ kind: "notFound" })
  expect(images).not.toHaveBeenCalled()
})
it("발행된 한 건만 조회해 직접 금액·연결·제외를 계산하고 내부 값을 제거한다", async () => {
  const item = data.plans[0].items[0]
  rpc.mockResolvedValue({
    data: {
      ...data,
      alias: "secret",
      authorId: "secret",
      shareToken: token,
      plans: [
        {
          ...data.plans[0],
          items: [
            item,
            { ...item, continuesItem: true, manualAmount: 100, days: null },
            { ...item, excluded: true },
            { ...item, quantity: null },
            { ...item, manualAmount: 0 },
          ],
        },
      ],
    },
  })
  const result = await getCustomerQuote(token)
  if (result.kind !== "ok") throw new Error()
  expect(rpc).toHaveBeenCalledExactlyOnceWith("customer_quote", {
    p_token: token,
  })
  const plan = result.quote.plans[0]
  expect(plan.items.map((i) => i.amount)).toEqual([300, 100, 0, null, 0])
  expect(plan.amounts.total).toBe(440)
  expect(plan.items[1].continuesItem).toBe(true)
  expect(JSON.stringify(result)).not.toMatch(
    /"id"|manualAmount|itemAmounts|secret|shareToken|supplierImageIds|authorId|alias|position/
  )
})
it("만료 표시만 바뀌고 조회와 발행일은 유지된다", async () => {
  vi.useFakeTimers()
  rpc.mockResolvedValue({ data })
  vi.setSystemTime(new Date("2026-12-31T10:00:00Z"))
  expect(await getCustomerQuote(token)).toMatchObject({
    kind: "ok",
    quote: { isExpired: false },
  })
  vi.setSystemTime(new Date("2027-01-01T10:00:00Z"))
  expect(await getCustomerQuote(token)).toMatchObject({
    kind: "ok",
    quote: { isExpired: true, issueDate: data.issueDate },
  })
})
it("장애와 깨진 응답에는 토큰이나 내부 오류를 기록하지 않는다", async () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {})
  rpc
    .mockResolvedValueOnce({ error: { message: token } })
    .mockResolvedValueOnce({ data: {} })
  expect(await getCustomerQuote(token)).toEqual({ kind: "error" })
  expect(await getCustomerQuote(token)).toEqual({ kind: "error" })
  expect(JSON.stringify(spy.mock.calls)).not.toContain(token)
})
