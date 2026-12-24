import { randomUUID } from "node:crypto"
import {
  emptySupplier,
  sampleQuote,
} from "../../../../../../tests/quote-fixture"
import { Workbook } from "exceljs"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { quoteStore } from "@/lib/quote-store/store"
import { quoteFormSchema, type QuoteItem } from "@/lib/validations/quote"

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
  vi.spyOn(quoteStore, "getEditor").mockImplementation(async (id) =>
    id !== quote.id
      ? null
      : {
          kind: "active",
          quote,
          supplier: quote.supplierSnapshot ?? emptySupplier,
          images: { logo: null, seal: null },
          supplierRevision: 1,
        }
  )
})
afterEach(() => {
  vi.restoreAllMocks()
})

function post(input: unknown, id = quote.id) {
  return POST(
    new Request("http://localhost/quotes/" + id + "/excel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
    { params: Promise.resolve({ id }) }
  )
}

async function workbook(response: Response) {
  expect(response.status).toBe(200)
  expect(response.headers.get("Content-Type")).toContain("spreadsheetml.sheet")
  expect(response.headers.get("Cache-Control")).toContain("no-store")
  const book = new Workbook()
  await book.xlsx.load(await response.arrayBuffer())
  return book
}

function item(position: number, values: Partial<QuoteItem> = {}): QuoteItem {
  return {
    id: randomUUID(),
    position,
    category: "운영",
    name: "PM",
    description: "운영 계획",
    quantity: 2,
    days: 3,
    unitPrice: 10000,
    excluded: false,
    note: "",
    ...values,
  }
}

function draft(items: QuoteItem[] = []) {
  const values = quoteFormSchema.parse(quote)
  values.plans[0].items = items
  return values
}

it("저장 필수 칸이 비어도 번호 없이 내려받고 원본에 쓰지 않습니다", async () => {
  const values = {
    ...draft(),
    issueDate: "",
    validDays: null,
    roundingUnit: null,
    notice: "임시 안내",
  }
  const response = await post({
    status: "draft",
    values,
    documentNumber: "임의 번호",
  })
  expect(response.headers.get("Content-Disposition")).toContain(
    encodeURIComponent("견적서.xlsx")
  )
  const sheet = (await workbook(response)).worksheets[0]
  expect(sheet.getCell("D3").value).toBeNull()
  expect(sheet.getCell("A18").value).toBe("임시 안내")
  expect(sheet.getCell("G17").result).toBe(0)
  expect(quote.title).toBe("")
})

it("안별 시트와 묶은 내역, 고정 금액 및 제외 행에 올바른 수식과 수식 결과를 씁니다", async () => {
  const values = draft([
    item(0, { description: "=1+2" }),
    item(1, { continuesItem: true, manualAmount: 1174567, quantity: null }),
    item(2, { name: "PM", days: null }),
    item(3, {
      category: "기타",
      excluded: true,
      manualAmount: 123,
      note: "별도",
    }),
  ])
  values.title = "체험/공연"
  values.roundingUnit = 100000
  values.plans[0].name = "시안/1"
  values.plans.push({
    id: randomUUID(),
    name: "시안:1",
    position: 1,
    items: [item(0, { manualAmount: 0 })],
  })
  const supplier = {
    ...emptySupplier,
    companyName: "편집 중인 회사",
  }
  const response = await post({ status: "draft", values, supplier })
  expect(response.headers.get("Content-Disposition")).toContain(
    encodeURIComponent("견적서_체험-공연.xlsx")
  )
  const book = await workbook(response)
  expect(book.worksheets.map((sheet) => sheet.name)).toEqual([
    "시안-1",
    "시안-1 (2)",
  ])
  const [sheet, other] = book.worksheets
  expect(sheet.getCell("A12").value).toBe("구분")
  expect(sheet.getCell("A15").master.address).toBe("A13")
  expect(sheet.getCell("A13").value).toBe("1. 운영")
  expect(sheet.getCell("D5").value).toBe("공\n급\n자")
  expect(sheet.pageSetup.printArea).toBe("A1:H24")
  expect(sheet.getCell("F6").value).toBe("편집 중인 회사")
  expect(sheet.getCell("A14").master.address).toBe("A13")
  expect(sheet.getCell("B14").master.address).toBe("B13")
  expect(sheet.getCell("B15").isMerged).toBe(false)
  expect(sheet.getCell("C13").value).toBe("=1+2")
  expect(sheet.getCell("G13").value).toMatchObject({
    formula: 'IF(OR(D13="",E13=""),"",D13*E13*F13)',
    result: 60000,
  })
  expect(sheet.getCell("G14").value).toBe(1174567)
  expect(sheet.getCell("G15").formula).toContain('OR(D15="",E15="")')
  expect(sheet.getCell("G15").result ?? "").toBe("")
  expect(sheet.getCell("G16").value).toMatchObject({
    formula: "SUM(G13:G15)",
    result: 1234567,
  })
  expect(sheet.getCell("G17").value).toBe(0)
  expect(sheet.getCell("H17").value).toBe("합계 제외\n별도")
  expect(sheet.getCell("G19").value).toMatchObject({
    formula: 'SUMIF(A13:A18,"소계",G13:G18)',
    result: 1234567,
  })
  expect(sheet.getCell("G20").formula).toBe("G19*$K$3")
  expect(sheet.getCell("G21").value).toMatchObject({
    formula: "SUM(G19:G20)*$K$5",
    result: 123457,
  })
  expect(sheet.getCell("$K$6").value).toBe(100000)
  expect(sheet.getCell("G22").value).toMatchObject({
    formula: "ROUNDDOWN(ROUND(SUM(G19:G21),12)/MAX(1,$K$6),0)*MAX(1,$K$6)",
    result: 1300000,
  })
  expect(sheet.getCell("B7").result).toBe(1300000)
  expect(other.getCell("G13").value).toBe(0)
  expect(other.getCell("B7").result).toBe(0)
})

it("발행 당시 공급자와 문서번호만 쓰고 사용자 글과 소수 곱셈을 보존합니다", async () => {
  const values = {
    ...draft([item(0, { quantity: 100, days: 0.29, unitPrice: 171 })]),
    title: "확정한 행사",
    clientName: "예시",
    profitRate: 0,
  }
  const supplier = { ...emptySupplier, companyName: "발행 당시" }
  quote = {
    ...quote,
    plans: values.plans,
    title: values.title,
    clientName: values.clientName,
    profitRate: values.profitRate,
    alias: "내부 전용",
    status: "published",
    supplierSnapshot: supplier,
    documentNumber: "S-miles : 20261224_01",
    shareToken: "a".repeat(48),
  }
  const response = await post({
    status: "published",
    values: draft(),
    supplier: { ...supplier, companyName: "임의 회사" },
  })
  const sheet = (await workbook(response)).worksheets[0]
  expect(sheet.getCell("D3").value).toBe(quote.documentNumber)
  expect(sheet.getCell("F6").value).toBe("발행 당시")
  expect(sheet.getCell("B6").value).toBe("확정한 행사")
  expect(sheet.getCell("G13").result).toBe(4959)
  expect(sheet.getCell("G18").result).toBe(4959)
  expect(JSON.stringify(sheet.getSheetValues())).not.toContain("내부 전용")
  expect((await post({ status: "draft", values })).status).toBe(409)
})

it("1원에 조금 못 미치는 0.99999999원을 1원으로 올리지 않습니다", async () => {
  const values = {
    ...draft([item(0, { quantity: 0.99, days: 1.01, unitPrice: 1 })]),
    managementRate: 0.0001,
    profitRate: 0,
  }
  const sheet = (await workbook(await post({ status: "draft", values })))
    .worksheets[0]
  expect(sheet.getCell("G15").result).toBe(1)
  expect(sheet.getCell("G18").result).toBe(0)
  expect(sheet.getCell("G18").formula).toContain("ROUND(SUM(G15:G17),12)")
})

it("범위 오류와 깨진 연결, 잘못된 입력은 내려받지 않습니다", async () => {
  for (const values of [
    draft([item(0, { quantity: -1 })]),
    draft([item(0, { continuesItem: true })]),
    { ...draft(), profitRate: 1 },
    { ...draft(), issueDate: "2026-02-30" },
    draft([item(0, { manualAmount: 0.5 })]),
  ]) {
    expect((await post({ status: "draft", values })).status).toBe(400)
  }
  expect((await post(null)).status).toBe(400)
})

it("없는 견적·휴지통·미승인 계정의 접근을 차단합니다", async () => {
  const input = { status: "draft", values: draft() }
  expect((await post(input, randomUUID())).status).toBe(404)
  vi.mocked(quoteStore.getEditor).mockResolvedValueOnce({
    kind: "trash",
    folderId: null,
  })
  expect((await post(input)).status).toBe(404)
  viewer.mockResolvedValue({ status: "pending" })
  expect((await post(input)).status).toBe(403)
})

it("Excel 한도 초과 시 재시도 시간을 반환하고 초안을 바꾸지 않습니다", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
  wait.mockResolvedValueOnce(41)
  const values = draft()
  const response = await post({ status: "draft", values })
  expect(wait).toHaveBeenLastCalledWith({ kind: "excel" })
  expect(response.status).toBe(429)
  expect(response.headers.get("Retry-After")).toBe("41")
  expect(response.headers.get("Cache-Control")).toContain("no-store")
  expect(response.headers.has("Content-Disposition")).toBe(false)
  expect(values).toEqual(draft())
})
