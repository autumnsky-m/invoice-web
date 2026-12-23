import { randomUUID } from "node:crypto"
import fs from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { groupProjects, matchesQuote } from "@/lib/quote/projects"
import {
  quoteFormSchema,
  type Quote,
  type QuoteItem,
} from "@/lib/validations/quote"

import type { StoreData } from "./schema"
import { createQuoteStore } from "./store"

const beforeMidnight = "2026-12-31T14:59:59.999Z"
const afterMidnight = "2026-12-31T15:00:00.000Z"
let dir: string
let file: string
let at: string
let store: ReturnType<typeof createQuoteStore>

beforeEach(async () => {
  dir = await fs.mkdtemp(join(tmpdir(), "quote-store-test-"))
  file = join(dir, "store.json")
  at = beforeMidnight
  store = createQuoteStore({ dir, now: () => new Date(at) })
})

afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  await fs.rm(file, { force: true })
  await fs.rmdir(dir)
})

function item(name: string, category = "운영"): QuoteItem {
  return {
    id: randomUUID(),
    name,
    category,
    description: "예시 내역",
    quantity: 2,
    days: 1.5,
    unitPrice: 100,
    excluded: false,
    note: "예시 비고",
    position: 0,
  }
}

function filled(quote: Quote) {
  const values = quoteFormSchema.parse(quote)
  return {
    ...values,
    title: "가상 행사",
    clientName: "예시 기관",
    venue: "예시 행사장",
    eventPeriod: "총 2일",
    paymentTerms: "행사 종료 후",
    notice: "별도 안내",
    plans: [{ ...values.plans[0], items: [item("안내 인력")] }],
  }
}

it("기존 형식에 연결 내역과 직접 금액을 추가하면 재시작과 복제 후에도 유지한다", async () => {
  const quote = await store.createQuote()
  const input = filled(quote)
  expect(await store.saveQuote(quote.id, input)).toEqual({ ok: true })
  const detail = {
    ...item("안내 인력"),
    position: 1,
    continuesItem: true,
    manualAmount: 120,
  }
  input.plans[0].items.push(detail)
  expect(await store.saveQuote(quote.id, input)).toEqual({ ok: true })
  const reopened = createQuoteStore({ dir })
  expect((await reopened.getQuote(quote.id))?.plans[0].items).toEqual(
    input.plans[0].items
  )
  expect((await reopened.listQuotes())[0].total).toBe(462)
  const copy = await reopened.duplicateQuote(quote.id)
  expect(copy?.plans[0].items[1]).toMatchObject({
    continuesItem: true,
    manualAmount: 120,
  })
  expect(copy?.plans[0].items[1].id).not.toBe(detail.id)
  for (const change of [
    { category: "다른 구분" },
    { manualAmount: -1 },
    { manualAmount: 0.5 },
  ]) {
    input.plans[0].items[1] = { ...detail, ...change }
    expect((await reopened.saveQuote(quote.id, input)).ok).toBe(false)
  }
  expect((await reopened.getQuote(quote.id))?.plans[0].items[1]).toEqual(detail)
  const moved = await reopened.moveToTrash({ kind: "quote", id: quote.id })
  if (!moved.ok) throw new Error("휴지통 이동 실패")
  expect(
    await reopened.restore({ kind: "batch", batchId: moved.batchId, count: 1 })
  ).toMatchObject({ ok: true })
  expect((await reopened.getQuote(quote.id))?.plans[0].items[1]).toEqual(detail)
})

async function fixture() {
  return JSON.parse(await fs.readFile(file, "utf8")) as StoreData
}

async function published() {
  const quote = await store.createQuote()
  await store.saveSupplier({
    ...(await store.getSupplier()),
    companyName: "예시 회사",
  })
  await store.setAlias(quote.id, "내부용 첫 제안")
  const result = await store.publish(quote.id, filled(quote))
  const original = await store.getQuote(quote.id)
  if (!result.ok || !original) throw new Error("발행 실패")
  return original
}

describe("견적 발행과 취소", () => {
  it("서버가 모든 안과 공급자를 검사하고 누락이나 잘못된 입력이 있으면 원본과 순번을 유지한다", async () => {
    const quote = await store.createQuote()
    const values = filled(quote)
    const row = values.plans[0].items[0]
    const result = await store.publish(quote.id, {
      ...values,
      plans: [
        {
          ...values.plans[0],
          items: [{ ...row, category: " ", name: "", manualAmount: -1 }],
        },
        { ...values.plans[0], id: randomUUID(), name: "2안", items: [] },
      ],
    })
    expect(result).toMatchObject({
      ok: false,
      reason: "invalid",
      fields: [
        { path: "plans.0.items.0.category" },
        { path: "plans.0.items.0.name" },
        { path: "plans.0.items.0.manualAmount" },
        { path: "plans.1.items" },
        { path: "supplier.companyName" },
      ],
    })
    expect(await store.getQuote(quote.id)).toEqual(quote)
    expect((await fixture()).counters).toEqual({})
    expect((await store.unpublish(quote.id)).ok).toBe(false)
  })

  it("두 인스턴스에서 같은 날 동시 발행해도 번호와 토큰이 다르고 같은 견적은 한 번만 발행한다", async () => {
    const other = createQuoteStore({ dir, now: () => new Date(at) })
    const first = await store.createQuote()
    const second = await other.createQuote()
    await store.saveSupplier({
      ...(await store.getSupplier()),
      companyName: "가상 공급자",
    })
    const [a, b, duplicate] = await Promise.all([
      store.publish(first.id, filled(first)),
      other.publish(second.id, filled(second)),
      other.publish(first.id, { ...filled(first), title: "중복 요청" }),
    ])
    expect(a).toMatchObject({
      ok: true,
      documentNumber: "S-miles : 20261231_01",
    })
    expect(b).toMatchObject({
      ok: true,
      documentNumber: "S-miles : 20261231_02",
    })
    expect(a.shareToken).toMatch(/^[0-9a-f]{48}$/)
    expect(b.shareToken).toMatch(/^[0-9a-f]{48}$/)
    expect(a.shareToken).not.toBe(b.shareToken)
    expect(duplicate.ok).toBe(false)
    expect((await other.getQuote(first.id))?.title).toBe("가상 행사")
    expect((await fixture()).counters).toEqual({ "2026-12-31": 2 })
  })

  it("한국 자정 이후 첫 발행은 작성일과 무관하게 새 순번을 쓰고 재발행은 번호와 링크를 유지한다", async () => {
    const first = await published()
    const second = await store.createQuote()
    at = afterMidnight
    const supplier = {
      companyName: "변경한 회사",
      businessNumber: "111-11",
      representative: "가상 대표",
      address: "가상 주소",
      businessType: "서비스",
      businessItem: "전시",
      phone: "02-123",
      fax: "02-456",
    }
    await store.saveSupplier(supplier)
    expect(await store.getEditor(first.id)).toMatchObject({
      supplier: first.supplierSnapshot,
    })
    expect(await store.unpublish(first.id)).toEqual({ ok: true })
    expect(await store.getEditor(first.id)).toMatchObject({
      supplier,
      quote: { status: "draft", updatedAt: afterMidnight },
    })
    expect(
      await store.publish(first.id, {
        ...quoteFormSchema.parse(first),
        title: "수정 행사",
      })
    ).toEqual({
      ok: true,
      documentNumber: first.documentNumber,
      shareToken: first.shareToken,
    })
    const current = await createQuoteStore({ dir }).getQuote(first.id)
    expect(current).toMatchObject({
      supplierSnapshot: supplier,
      title: "수정 행사",
      alias: first.alias,
      status: "published",
    })
    expect(second.issueDate).toBe("2026-12-31")
    expect(await store.publish(second.id, filled(second))).toMatchObject({
      documentNumber: "S-miles : 20270101_01",
    })
    expect((await fixture()).counters).toEqual({
      "2026-12-31": 1,
      "2027-01-01": 1,
    })
  })

  it("발행·취소 파일 교체 실패 시 직전 상태를 그대로 유지한다", async () => {
    const quote = await store.createQuote()
    await store.saveSupplier({
      ...(await store.getSupplier()),
      companyName: "가상 공급자",
    })
    const input = filled(quote)
    const before = await fs.readFile(file)
    const rename = vi.spyOn(fs, "rename")
    rename.mockRejectedValueOnce(new Error("교체 실패"))
    await expect(store.publish(quote.id, input)).rejects.toThrow("교체 실패")
    expect(await fs.readFile(file)).toEqual(before)
    expect(await store.publish(quote.id, input)).toMatchObject({
      documentNumber: "S-miles : 20261231_01",
    })
    const issued = await fs.readFile(file)
    rename.mockRejectedValueOnce(new Error("교체 실패"))
    await expect(store.unpublish(quote.id)).rejects.toThrow("교체 실패")
    expect(await fs.readFile(file)).toEqual(issued)
  })
})

describe("시험용 견적 저장", () => {
  it("조회만으로 파일을 만들지 않고 새 견적을 미분류 1안으로 생성한다", async () => {
    expect(await store.listQuotes()).toEqual([])
    expect(await store.getQuote("unknown")).toBeNull()
    expect(await store.duplicateQuote("unknown")).toBeNull()
    expect(await fs.readdir(dir)).toEqual([])
    const quote = await store.createQuote()
    expect(quote).toMatchObject({
      title: "",
      clientName: "",
      status: "draft",
      issueDate: "2026-12-31",
      validDays: 7,
      managementRate: 0,
      profitRate: 0.1,
      roundingUnit: 1,
      alias: null,
      documentNumber: null,
      shareToken: null,
      supplierSnapshot: null,
      trashBatchId: null,
      createdAt: beforeMidnight,
      updatedAt: beforeMidnight,
      plans: [{ name: "1안", position: 0, items: [] }],
    })
    expect(await createQuoteStore({ dir }).getQuote(quote.id)).toEqual(quote)
    expect(await store.listQuotes()).toEqual([
      {
        id: quote.id,
        title: "",
        clientName: "",
        issueDate: "2026-12-31",
        status: "draft",
        documentNumber: null,
        total: 0,
      },
    ])
    const data = await fixture()
    expect(data).toMatchObject({
      supplier: { id: 1, companyName: "" },
      folders: [],
      trashBatches: [],
      counters: {},
    })
    expect(data.quotes[0]).not.toHaveProperty("total")
  })

  it("여러 안과 행의 화면 순서·입력값을 함께 보관하고 첫 안 총계로 목록을 만든다", async () => {
    const quote = await store.createQuote()
    const values = filled(quote)
    const first = values.plans[0]
    const second = {
      id: randomUUID(),
      name: "선택안",
      position: 0,
      items: [{ ...item("배너", "홍보"), quantity: 0 }],
    }
    first.name = "현장 운영안"
    first.items.push(
      { ...item("전단", "홍보"), quantity: null },
      { ...item("운영 지원"), days: null }
    )
    values.plans = [second, first]
    at = afterMidnight
    expect(await store.saveQuote(quote.id, values)).toEqual({ ok: true })
    const reopened = createQuoteStore({ dir })
    const saved = await reopened.getQuote(quote.id)
    expect(saved).toEqual({
      ...quote,
      ...values,
      updatedAt: afterMidnight,
      plans: [
        second,
        {
          ...first,
          position: 1,
          items: [
            first.items[0],
            { ...first.items[2], position: 1 },
            { ...first.items[1], position: 2 },
          ],
        },
      ],
    })
    expect((await reopened.listQuotes())[0].total).toBe(0)
    values.plans = [first]
    first.items.splice(1)
    await store.saveQuote(quote.id, values)
    expect((await reopened.listQuotes())[0].total).toBe(330)
    expect((await reopened.getQuote(quote.id))?.plans).toEqual([first])
  })

  it("필수 칸·잘못된 범위·잘못된 구조를 거절하고 기존 파일을 바꾸지 않는다", async () => {
    const quote = await store.createQuote()
    const input = filled(quote)
    await store.saveQuote(quote.id, input)
    const previous = await fs.readFile(file)
    expect(
      await store.saveQuote(quote.id, {
        ...input,
        clientName: " ",
        validDays: null,
      })
    ).toMatchObject({
      ok: false,
      reason: "missing",
      fields: [{ path: "clientName" }, { path: "validDays" }],
    })
    expect(await store.saveQuote(quote.id, { ...input, plans: [] })).toEqual({
      ok: false,
      reason: "failed",
    })
    expect(await store.saveQuote("unknown", input)).toEqual({
      ok: false,
      reason: "failed",
    })
    input.plans[0].items[0].unitPrice = -1
    expect(await store.saveQuote(quote.id, input)).toMatchObject({
      ok: false,
      reason: "invalid",
    })
    expect(await fs.readFile(file)).toEqual(previous)
  })

  it("본문 입력에 섞인 상태·별칭·번호·작성자와 링크는 저장하지 않는다", async () => {
    const quote = await store.createQuote()
    const values = {
      ...filled(quote),
      id: randomUUID(),
      status: "published",
      authorId: "other",
      alias: "변경",
      shareToken: "ef".repeat(24),
      documentNumber: "번호",
      trashBatchId: randomUUID(),
    }
    expect(await store.saveQuote(quote.id, values)).toEqual({ ok: true })
    expect(await store.getQuote(quote.id)).toMatchObject({
      id: quote.id,
      status: "draft",
      authorId: quote.authorId,
      alias: null,
      shareToken: null,
      documentNumber: null,
      trashBatchId: null,
    })
  })

  it("발행 중에는 본문을 잠그고 새 날짜와 새 식별자로 독립된 작성 중 복제본을 만든다", async () => {
    const original = await published()
    const before = await fs.readFile(file)
    expect(await store.saveQuote(original.id, filled(original))).toEqual({
      ok: false,
      reason: "failed",
    })
    expect(await fs.readFile(file)).toEqual(before)
    at = afterMidnight
    const copy = await store.duplicateQuote(original.id)
    expect(copy).toMatchObject({
      title: original.title,
      clientName: original.clientName,
      issueDate: "2027-01-01",
      createdAt: afterMidnight,
      alias: null,
      documentNumber: null,
      shareToken: null,
      supplierSnapshot: null,
      trashBatchId: null,
      status: "draft",
    })
    if (!copy) throw new Error("복제 실패")
    expect(copy.id).not.toBe(original.id)
    expect(copy.plans[0].id).not.toBe(original.plans[0].id)
    expect(copy.plans[0].items[0].id).not.toBe(original.plans[0].items[0].id)
    expect(copy.plans[0].items[0]).toEqual({
      ...original.plans[0].items[0],
      id: copy.plans[0].items[0].id,
    })
    const rows = await store.listQuotes()
    expect(rows.map((row) => row.id)).toEqual([copy.id, original.id])
    expect(rows[1].alias).toBe(original.alias)
    expect(rows[1]).not.toHaveProperty("shareToken")
    expect(rows[1]).not.toHaveProperty("supplierSnapshot")
    copy.plans[0].items[0].unitPrice = 777
    expect(await store.saveQuote(copy.id, copy)).toEqual({ ok: true })
    expect(await store.getQuote(original.id)).toEqual(original)
    expect((await fixture()).counters).toEqual({ "2026-12-31": 1 })
  })

  it("휴지통에 있는 견적을 일반 조회·저장·복제 대상에서 제외한다", async () => {
    const quote = await store.createQuote()
    const data = await fixture()
    const id = randomUUID()
    data.trashBatches.push({
      id,
      folderName: null,
      manual: false,
      deletedAt: at,
      deletedBy: quote.authorId,
    })
    data.quotes[0].trashBatchId = id
    await fs.writeFile(file, JSON.stringify(data))
    expect(await store.listQuotes()).toEqual([])
    expect(await store.getQuote(quote.id)).toBeNull()
    expect(await store.duplicateQuote(quote.id)).toBeNull()
    expect((await store.setAlias(quote.id, "변경")).ok).toBe(false)
    expect((await store.saveQuote(quote.id, filled(quote))).ok).toBe(false)
    expect(await fixture()).toEqual(data)
  })
})

describe("프로젝트와 공급자 정보", () => {
  it("동시에 만든 빈 폴더의 공백을 정리하고 재시작해도 중복 없이 유지한다", async () => {
    const other = createQuoteStore({ dir })
    expect((await store.createFolder("  \t ")).ok).toBe(false)
    const results = await Promise.all([
      store.createFolder("  봄   행사 "),
      other.createFolder("봄\t행사"),
    ])
    expect(results).toEqual([
      { ok: true, name: "봄 행사", created: true },
      { ok: true, name: "봄 행사", created: false },
    ])
    await store.createFolder("가을 행사")
    expect(await createQuoteStore({ dir }).listProjects()).toMatchObject({
      manualFolders: [{ name: "가을 행사" }, { name: "봄 행사" }],
      quotes: [],
    })
  })

  it("발행 중인 견적은 단독 이동과 같은 폴더 이동을 모두 거절한다", async () => {
    const original = await published()
    const other = await store.duplicateQuote(original.id)
    if (!other) throw new Error("복제 실패")
    const previous = await fixture()
    const blocked = { ok: false, reason: "published" }
    expect(await store.moveToTrash({ kind: "quote", id: original.id })).toEqual(
      blocked
    )
    for (const quoteIds of [[other.id], [other.id, original.id]]) {
      expect(
        await store.moveToTrash({
          kind: "folder",
          name: original.title,
          version: null,
          quoteIds,
        })
      ).toEqual(blocked)
    }
    expect(await fixture()).toEqual(previous)
  })

  it("발행 취소한 견적을 복원하면 문서번호·기존 링크와 본문이 유지되고 영구 삭제해도 순번은 남는다", async () => {
    const original = await published()
    expect(await store.unpublish(original.id)).toEqual({ ok: true })
    const data = await fixture()
    const target = { kind: "quote" as const, id: original.id }
    const moved = await store.moveToTrash(target)
    if (!moved.ok) throw new Error("이동 실패")
    const batch = { kind: "batch" as const, batchId: moved.batchId, count: 1 }
    const view = await store.listTrash()
    expect(JSON.stringify(view)).not.toContain(original.shareToken)
    expect((await store.publish(original.id, filled(original))).ok).toBe(false)
    expect(await store.restore(batch)).toMatchObject({ ok: true })
    expect(await fixture()).toEqual(data)
    expect(
      await store.publish(original.id, quoteFormSchema.parse(original))
    ).toEqual({
      ok: true,
      documentNumber: original.documentNumber,
      shareToken: original.shareToken,
    })
    await store.unpublish(original.id)
    const again = await store.moveToTrash(target)
    if (!again.ok) throw new Error("재이동 실패")
    await store.purge({ ...batch, batchId: again.batchId })
    expect(await fixture()).toMatchObject({
      quotes: [],
      trashBatches: [],
      counters: data.counters,
    })
    const next = await store.createQuote()
    expect(await store.publish(next.id, filled(next))).toMatchObject({
      documentNumber: "S-miles : 20261231_02",
    })
  })

  it("같은 행사명은 광고주와 무관하게 합치고 마지막 견적 이동 후 직접 만든 폴더만 남긴다", async () => {
    const a = await store.createQuote()
    const b = await store.createQuote()
    await store.createFolder("직접 만든 행사")
    await store.saveQuote(a.id, filled(a))
    await store.saveQuote(b.id, {
      ...filled(b),
      title: " 가상   행사 ",
      clientName: "다른 광고주",
    })
    expect(await store.createFolder(" 가상 행사 ")).toMatchObject({
      created: false,
    })
    await store.setAlias(b.id, "  제안 A  ")
    const { quotes, manualFolders } = await createQuoteStore({
      dir,
    }).listProjects()
    const manualNames = manualFolders.map((f) => f.name)
    expect(manualNames).toEqual(["직접 만든 행사"])
    const { folders } = groupProjects(quotes, manualNames)
    expect(folders.map((f) => f.quotes.length)).toEqual([0, 2])
    expect(quotes.filter((q) => matchesQuote(q, "가상 행사"))).toHaveLength(2)
    for (const query of ["제안 a", "다른 광고주"]) {
      expect(quotes.filter((q) => matchesQuote(q, query))).toEqual([
        expect.objectContaining({ id: b.id, alias: "제안 A", total: 330 }),
      ])
    }
    for (const quote of [a, b]) {
      await store.saveQuote(quote.id, {
        ...filled(quote),
        title: "직접 만든 행사",
      })
    }
    const next = await store.listProjects()
    expect(
      groupProjects(
        next.quotes,
        next.manualFolders.map((f) => f.name)
      ).folders
    ).toMatchObject([{ name: "직접 만든 행사", manual: true }])
  })

  it("별칭과 공급자 저장은 견적 본문과 복구 기준 시각을 보존하고 빈 별칭은 지운다", async () => {
    const original = await store.createQuote()
    at = afterMidnight
    const supplier = await store.getSupplier()
    await Promise.all([
      store.setAlias(original.id, "  제안 1 "),
      store.saveSupplier({ ...supplier, companyName: "예시 업체" }),
    ])
    expect(await store.getQuote(original.id)).toEqual({
      ...original,
      alias: "제안 1",
    })
    await store.saveQuote(original.id, filled(original))
    expect((await store.getQuote(original.id))?.alias).toBe("제안 1")
    expect(await store.setAlias(original.id, "    ")).toEqual({ ok: true })
    expect((await store.getQuote(original.id))?.alias).toBeNull()
    expect((await store.listProjects()).quotes[0]).not.toHaveProperty("alias")
  })

  it("발행된 견적은 별칭만 바꾸고 발행 당시 공급자와 문서 정보를 유지한다", async () => {
    const original = await published()
    at = afterMidnight
    const supplier = {
      companyName: "새 예시 회사",
      businessNumber: "000-00-00000",
      address: "가상 주소",
      representative: "예시 대표",
      businessType: "서비스",
      businessItem: "행사",
      phone: "02-000",
      fax: "01-000",
    }
    expect(await store.saveSupplier(supplier)).toEqual({ ok: true })
    expect(await store.setAlias(original.id, "최종안")).toEqual({ ok: true })
    const reopened = createQuoteStore({ dir })
    expect(await reopened.getSupplier()).toStrictEqual(supplier)
    expect(await reopened.getQuote(original.id)).toEqual({
      ...original,
      alias: "최종안",
    })
    expect((await fixture()).supplier.updatedAt).toBe(afterMidnight)
  })

  it("공급자 번호 칸의 잘못된 형식을 거절하고 빈칸은 허용한다", async () => {
    const blank = await store.getSupplier()
    expect(Object.values(blank)).toEqual(Array(8).fill(""))
    expect(await store.saveSupplier(blank)).toEqual({ ok: true })
    for (const field of ["businessNumber", "phone", "fax"]) {
      expect(
        (await store.saveSupplier({ ...blank, [field]: "123 ABC" })).ok
      ).toBe(false)
    }
    expect(await store.getSupplier()).toEqual(blank)
  })
})

describe("파일 보존과 실행 환경", () => {
  it("같은 파일을 쓰는 두 인스턴스의 동시 생성·저장과 연속 수정이 순서대로 남는다", async () => {
    const other = createQuoteStore({ dir })
    const quotes = await Promise.all(
      Array.from({ length: 8 }, (_, i) => (i % 2 ? store : other).createQuote())
    )
    await Promise.all(
      quotes.map((quote, i) =>
        (i % 2 ? other : store).saveQuote(quote.id, {
          ...filled(quote),
          title: `행사 ${i}`,
        })
      )
    )
    const rows = await store.listQuotes()
    expect(rows).toHaveLength(8)
    expect(new Set(rows.map((row) => row.title))).toEqual(
      new Set(quotes.map((_, i) => `행사 ${i}`))
    )
    const [quote] = quotes
    const input = filled(quote)
    await Promise.all([
      store.saveQuote(quote.id, input),
      other.saveQuote(quote.id, { ...input, title: "마지막 수정" }),
    ])
    expect((await store.getQuote(quote.id))?.title).toBe("마지막 수정")
    expect(await fs.readdir(dir)).toEqual(["store.json"])
  })

  it("파일 교체 실패 시 이전 견적을 보존하고 임시 파일을 정리한 뒤 다시 저장한다", async () => {
    const quote = await store.createQuote()
    const previous = await fs.readFile(file)
    const input = filled(quote)
    vi.spyOn(fs, "rename").mockRejectedValueOnce(new Error("교체 실패 예시"))
    await expect(store.saveQuote(quote.id, input)).rejects.toThrow(
      "교체 실패 예시"
    )
    expect(await fs.readFile(file)).toEqual(previous)
    expect(await fs.readdir(dir)).toEqual(["store.json"])
    expect(await store.saveQuote(quote.id, input)).toEqual({ ok: true })
  })

  it("깨진 JSON·잘못된 구조·유실된 발행 정보·중복 식별자를 덮어쓰지 않는다", async () => {
    const quote = await published()
    const data = await fixture()
    for (const damaged of [
      '{"title":"민감한 예시 문구"',
      JSON.stringify({ quotes: [] }),
      JSON.stringify({
        ...data,
        quotes: [{ ...quote, supplierSnapshot: null }],
      }),
      JSON.stringify({ ...data, quotes: [{ ...quote, managementRate: -1 }] }),
      JSON.stringify({ ...data, quotes: [quote, quote] }),
      JSON.stringify({ ...data, unknown: true }),
    ]) {
      await fs.writeFile(file, damaged)
      await expect(store.listQuotes()).rejects.toThrow(
        /^견적 저장 파일이 손상되었습니다\. 기존 파일을 확인해 주세요\.$/
      )
      await expect(store.createQuote()).rejects.toThrow("손상")
      expect(await fs.readFile(file, "utf8")).toBe(damaged)
    }
  })

  it("저장 파일의 안 또는 품목 순번이 뒤바뀌거나 중복되면 덮어쓰지 않는다", async () => {
    const quote = await store.createQuote()
    const values = filled(quote)
    const first = values.plans[0]
    first.items.push(item("추가 인력"))
    values.plans.push({ ...first, id: randomUUID(), name: "2안", items: [] })
    expect(await store.saveQuote(quote.id, values)).toEqual({ ok: true })
    const data = await fixture()
    for (const target of ["안", "품목"]) {
      for (const positions of [
        [1, 0],
        [0, 0],
      ]) {
        const copy = structuredClone(data)
        const plans = copy.quotes[0].plans
        const rows = target === "안" ? plans : plans[0].items
        rows.forEach((row, i) => {
          row.position = positions[i]
        })
        const damaged = JSON.stringify(copy)
        await fs.writeFile(file, damaged)
        await expect(store.listQuotes()).rejects.toThrow("손상")
        await expect(store.saveQuote(quote.id, values)).rejects.toThrow("손상")
        expect(await fs.readFile(file, "utf8")).toBe(damaged)
      }
    }
  })

  it("환경 변수로 지정한 별도 폴더에만 저장한다", async () => {
    vi.stubEnv("QUOTE_STORE_DIR", dir)
    const quote = await createQuoteStore().createQuote()
    expect(await store.getQuote(quote.id)).toEqual(quote)
  })

  it("운영 환경에서는 모듈을 불러올 수 있어도 모든 저장소 호출을 차단한다", async () => {
    const quote = await store.createQuote()
    const previous = await fs.readFile(file)
    vi.stubEnv("QUOTE_STORE_DIR", dir)
    vi.stubEnv("NODE_ENV", "production")
    vi.resetModules()
    const { quoteStore } = await import("./store")
    for (const action of [
      () => store.createQuote(),
      () => store.listQuotes(),
      () => store.getQuote(quote.id),
      () => store.saveQuote(quote.id, filled(quote)),
      () => store.duplicateQuote(quote.id),
      () => quoteStore.listQuotes(),
    ])
      await expect(action()).rejects.toThrow("로컬 개발")
    expect(await fs.readFile(file)).toEqual(previous)
  })
})
