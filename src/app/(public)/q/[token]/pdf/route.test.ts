import { afterEach, describe, expect, it, vi } from "vitest"

import type { CustomerQuote } from "@/lib/quote/types"
import * as pdf from "@/lib/quote-pdf/document"
import { quoteStore } from "@/lib/quote-store/store"

import { GET } from "./route"

vi.mock("@/lib/quote-store/store", () => ({
  quoteStore: { getCustomerQuote: vi.fn() },
}))

const { wait } = vi.hoisted(() => ({ wait: vi.fn(async () => 0) }))
vi.mock("@/lib/quote-store/export-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/quote-store/export-limit")>()),
  exportWait: wait,
}))
const lookup = vi.mocked(quoteStore.getCustomerQuote)
const token = "a".repeat(48)
function get(query = "") {
  return GET(new Request(`http://localhost/q/${token}/pdf${query}`), {
    params: Promise.resolve({ token }),
  })
}

const quote: CustomerQuote = {
  documentNumber: "S-miles : 20261223_01",
  title: "가상 행사",
  clientName: "예시",
  eventPeriod: "",
  venue: "",
  paymentTerms: "",
  issueDate: "2026-12-23",
  validDays: 7,
  expiresOn: "2026-12-30",
  isExpired: true,
  managementRate: 0,
  profitRate: 0,
  notice: "",
  columnWidths: null,
  supplier: {
    companyName: "㈜예시",
    businessNumber: "",
    representative: "",
    address: "",
    businessType: "",
    businessItem: "",
    phone: "",
    fax: "",
  },
  plans: ["기본안", "확장안"].map((name, index) => {
    const amount = 1000 * (index + 1)
    const category = "현장 운영"
    return {
      name,
      items: [
        {
          category,
          name: "진행요원",
          description: "안내".repeat(25),
          quantity: null,
          days: null,
          unitPrice: null,
          amount,
          excluded: false,
          note: "",
        },
      ],
      amounts: {
        categorySubtotals: [{ category, amount }],
        subtotal: amount,
        managementFee: 0,
        profit: 0,
        total: amount,
      },
    }
  }),
}

afterEach(() => {
  vi.restoreAllMocks()
  lookup.mockReset()
})

async function expectError(response: Response, status: number) {
  expect(response.status).toBe(status)
  expect(response.headers.get("content-type")).toContain("text/html")
  expect(response.headers.has("content-disposition")).toBe(false)
  expect(response.headers.get("cache-control")).toContain("no-store")
  expect(response.headers.get("x-robots-tag")).toContain("noindex")
  const body = await response.text()
  expect(body).not.toContain(token)
  expect(body).not.toContain(quote.title)
  return body
}

describe("고객 PDF 다운로드", () => {
  it("만료된 발행본도 선택한 안만 실제 한글 PDF로 만듭니다", async () => {
    lookup.mockResolvedValue({ kind: "ok", quote })
    const render = vi.spyOn(pdf, "renderQuotePdf")
    const response = await get("?plan=2")
    expect(lookup).toHaveBeenCalledWith(token)
    expect(render).toHaveBeenCalledWith(quote, quote.plans[1])
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("application/pdf")
    expect(response.headers.get("cache-control")).toBe("private, no-store")
    expect(response.headers.get("x-robots-tag")).toContain("noindex")
    expect(
      decodeURIComponent(response.headers.get("content-disposition")!)
    ).toContain("_확장안.pdf")
    expect(
      Buffer.from(await response.arrayBuffer())
        .subarray(0, 5)
        .toString()
    ).toBe("%PDF-")
  })
  it("한자와 글꼴에 없는 글자가 있어도 대체 글꼴로 깨지지 않게 만듭니다", async () => {
    const [plan] = quote.plans
    lookup.mockResolvedValue({
      kind: "ok",
      quote: {
        ...quote,
        clientName: "代表 😀",
        plans: [{ ...plan!, items: [{ ...plan!.items[0]!, name: "一式 ✔" }] }],
      },
    })
    const response = await get()
    expect(response.status).toBe(200)
    const body = Buffer.from(await response.arrayBuffer()).toString("latin1")
    expect(body).toContain("NotoSansKR")
    expect(body).not.toContain("/Helvetica")
  })
  it("글자를 바꾼 뒤 이름이 같아지는 구분도 합치지 않아 소계가 맞습니다", async () => {
    const [plan] = quote.plans
    const categories = ["무대", "무대\u200B", "영상 🎥", "영상 🎤"]
    const { value } = await pdf.printableQuote(quote, {
      ...plan!,
      items: categories.map((category) => ({ ...plan!.items[0]!, category })),
    })
    expect(value.groups.map((group) => group.category)).toEqual([
      "무대",
      "무대",
      "영상 □",
      "영상 □",
    ])
  })
  it("형식 오류, 없는 안, 유효하지 않은 링크는 같은 404 안내를 보냅니다", async () => {
    const invalid = await expectError(await get("?plan=0"), 404)
    expect(lookup).not.toHaveBeenCalled()
    lookup
      .mockResolvedValueOnce({ kind: "ok", quote })
      .mockResolvedValueOnce({ kind: "notFound" })
    expect(await expectError(await get("?plan=3"), 404)).toBe(invalid)
    expect(await expectError(await get(), 404)).toBe(invalid)
  })
  it("조회 장애와 렌더링 실패는 다운로드 대신 재시도 안내를 보냅니다", async () => {
    lookup
      .mockResolvedValueOnce({ kind: "error" })
      .mockResolvedValueOnce({ kind: "ok", quote })
    const unavailable = await expectError(await get(), 503)
    expect(unavailable).toContain("다시 시도")
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.spyOn(pdf, "renderQuotePdf").mockRejectedValueOnce(new Error(token))
    expect(await expectError(await get(), 503)).toBe(unavailable)
    expect(JSON.stringify(log.mock.calls)).not.toContain(token)
  })
})

it("고객 링크의 모든 안은 같은 한도를 사용하고 초과 시 대기 시간을 안내합니다", async () => {
  lookup.mockResolvedValue({ kind: "ok", quote })
  const log = vi.spyOn(console, "warn").mockImplementation(() => {})
  const render = vi.spyOn(pdf, "renderQuotePdf")
  wait.mockResolvedValueOnce(14)
  const r = await get("?plan=2")
  expect(wait).toHaveBeenLastCalledWith({
    kind: "pdf",
    token,
  })
  expect(r.headers.get("Retry-After")).toBe("14")
  expect(await expectError(r, 429)).toContain("14초")
  expect(render).not.toHaveBeenCalled()
  expect(JSON.stringify(log.mock.calls)).not.toContain(token)
})
it("한도 조회 중 발행 취소는 404, 저장소 장애는 503으로 처리합니다", async () => {
  lookup.mockResolvedValue({ kind: "ok", quote })
  wait.mockResolvedValueOnce(-1).mockRejectedValueOnce(new Error(token))
  vi.spyOn(console, "error").mockImplementation(() => {})
  await expectError(await get(), 404)
  await expectError(await get(), 503)
})
