import {
  emptySupplier,
  sampleQuote,
} from "../../../../../../tests/quote-fixture"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { quoteStore } from "@/lib/quote-store/store"
import { quoteFormSchema } from "@/lib/validations/quote"

import { POST } from "./route"

const { wait } = vi.hoisted(() => ({ wait: vi.fn(async () => 0) }))
vi.mock("@/lib/quote-store/export-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/quote-store/export-limit")>()),
  exportWait: wait,
}))
const viewer = vi.hoisted(() => vi.fn())
vi.mock("@/lib/auth/session", () => ({ getViewer: viewer }))

let quote: ReturnType<typeof sampleQuote>
beforeEach(() => {
  viewer.mockResolvedValue({ status: "approved" })
  quote = sampleQuote()
  vi.spyOn(quoteStore, "getEditor").mockImplementation(async () => ({
    kind: "active",
    quote,
    supplier: emptySupplier,
    images: { logo: null, seal: null },
    supplierRevision: 1,
  }))
})
afterEach(() => {
  vi.restoreAllMocks()
  wait.mockClear()
})

function post(input: unknown, query = "") {
  return POST(
    new Request(`http://localhost/quotes/${quote.id}/pdf${query}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
    { params: Promise.resolve({ id: quote.id }) }
  )
}

function draft() {
  return {
    ...quoteFormSchema.parse(quote),
    title: "가상 행사",
    issueDate: "",
    validDays: null,
  }
}

it("번호와 작성일이 없는 작성 중 견적도 행사명 파일로 만든다", async () => {
  const response = await post({ status: "draft", values: draft() })
  expect(response.status).toBe(200)
  expect(response.headers.get("Content-Type")).toBe("application/pdf")
  expect(response.headers.get("Cache-Control")).toContain("no-store")
  expect(response.headers.get("Content-Disposition")).toContain(
    encodeURIComponent("견적서_가상 행사.pdf")
  )
  const body = new Uint8Array(await response.arrayBuffer())
  expect(new TextDecoder().decode(body.slice(0, 5))).toBe("%PDF-")
  expect(wait).toHaveBeenLastCalledWith({ kind: "excel" })
})

it("미리본 뒤 발행본이나 공급자 정보가 바뀌면 만들지 않는다", async () => {
  const values = draft()
  expect(
    (await post({ status: "draft", values, supplierRevision: 2 })).status
  ).toBe(412)
  expect(
    (await post({ status: "draft", values, supplierRevision: 1 })).status
  ).toBe(200)
  quote = { ...quote, status: "published", revision: 3 }
  expect((await post({ status: "published", revision: 2 })).status).toBe(409)
})

it("없는 안·미승인·한도 초과는 파일을 만들지 않는다", async () => {
  const input = { status: "draft", values: draft() }
  expect((await post(input, "?plan=2")).status).toBe(404)
  expect((await post(input, "?plan=0")).status).toBe(404)
  // 만들 수 없는 요청은 한도를 쓰지 않습니다.
  expect(wait).not.toHaveBeenCalled()
  vi.spyOn(console, "warn").mockImplementation(() => {})
  wait.mockResolvedValueOnce(12)
  const limited = await post(input)
  expect(limited.status).toBe(429)
  expect(limited.headers.get("Retry-After")).toBe("12")
  viewer.mockResolvedValue({ status: "signed-out" })
  expect((await post(input)).status).toBe(403)
})
