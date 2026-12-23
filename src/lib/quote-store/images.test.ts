import { randomUUID } from "node:crypto"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Workbook } from "exceljs"
import sharp from "sharp"
import { afterEach, beforeEach, expect, it } from "vitest"

import { renderQuoteExcel } from "@/lib/quote-excel/workbook"
import { noImages, pngPrefix } from "@/lib/supplier-images"
import { quoteFormSchema } from "@/lib/validations/quote"
import { createQuoteStore } from "./store"

let dir: string
let store: ReturnType<typeof createQuoteStore>
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "supplier-images-"))
  store = createQuoteStore({ dir })
})
afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

async function fixture(width: number, height: number) {
  const png = await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 20, g: 100, b: 220, alpha: 0.5 },
    },
  })
    .png()
    .toBuffer()
  return pngPrefix + png.toString("base64")
}

async function draft() {
  const q = await store.createQuote()
  const values = quoteFormSchema.parse(q)
  values.title = "가상 행사"
  values.clientName = "테스트"
  values.plans[0].items.push({
    id: randomUUID(),
    position: 0,
    name: "운영",
    category: "비용",
    description: "",
    quantity: 1,
    days: 1,
    unitPrice: 100,
    excluded: false,
    note: "",
  })
  return { id: q.id, values }
}

it("작성 중에는 공급자 설정에 저장한 로고와 도장만 각각 반영합니다", async () => {
  const { id } = await draft()
  const supplier = await store.getSupplier()
  expect(await store.getEditor(id)).toMatchObject({ images: noImages })

  await store.saveSupplier(supplier, { logo: await fixture(40, 60) })
  const { logo } = (await store.getSupplierSettings()).images
  expect(logo).toEqual(expect.any(String))
  expect(await store.getEditor(id)).toMatchObject({
    images: { logo, seal: null },
  })

  await store.saveSupplier(supplier, { seal: await fixture(32, 32) })
  const { seal } = (await store.getSupplierSettings()).images
  expect(seal).toEqual(expect.any(String))
  expect(await store.getEditor(id)).toMatchObject({ images: { logo, seal } })

  await store.saveSupplier(supplier, { logo: null })
  expect(await store.getEditor(id)).toMatchObject({
    images: { logo: null, seal },
  })
  await store.saveSupplier(supplier, { seal: null })
  expect(await store.getEditor(id)).toMatchObject({ images: noImages })
})

it("공통 이미지 교체와 삭제가 발행본에 소급되지 않습니다", async () => {
  const info = { ...(await store.getSupplier()), companyName: "예시" }
  const files = { logo: await fixture(100, 30), seal: await fixture(50, 50) }
  expect(await store.saveSupplier(info, files)).toEqual({ ok: true })
  const initial = (await store.getSupplierSettings()).images
  expect(initial).toMatchObject({
    logo: expect.any(String),
    seal: expect.any(String),
  })
  await store.saveSupplier({ ...info, phone: "123" })
  expect((await store.getSupplierSettings()).images).toEqual(initial)
  const { id, values } = await draft()
  const result = await store.publish(id, values)
  if (!result.ok || !result.shareToken) throw new Error()
  const replacement = await fixture(36, 36)
  await store.saveSupplier(info, { logo: null, seal: replacement })
  store = createQuoteStore({ dir })
  const newer = (await store.getSupplierSettings()).images
  expect(newer.seal).not.toBe(initial.seal)
  expect(newer.logo).toBeNull()
  const customer = await store.getCustomerQuote(result.shareToken)
  expect(customer).toMatchObject({ kind: "ok", quote: { images: initial } })
  expect(JSON.stringify(customer)).not.toContain("imageIds")
  expect(await store.getEditor(id)).toMatchObject({ images: initial })
  await store.unpublish(id)
  expect((await store.getCustomerQuote(result.shareToken)).kind).toBe(
    "notFound"
  )
  expect(await store.getEditor(id)).toMatchObject({ images: newer })
  await store.publish(id, values)
  await store.saveSupplier(info, noImages)
  expect(await store.getEditor(id)).toMatchObject({ images: newer })
  expect((await store.getSupplierSettings()).images).toEqual(noImages)
  expect(await store.getCustomerQuote(result.shareToken)).toMatchObject({
    kind: "ok",
    quote: { images: newer },
  })
})

it("작성 중과 발행 후 모두 견적 작성 화면과 Excel의 모든 안에 로고와 도장을 넣습니다", async () => {
  const info = { ...(await store.getSupplier()), companyName: "예시" }
  await store.saveSupplier(info, {
    logo: await fixture(90, 30),
    seal: await fixture(40, 40),
  })
  const { id, values } = await draft()
  values.plans.push({
    ...values.plans[0],
    id: randomUUID(),
    position: 1,
    name: "확장안",
    items: values.plans[0].items.map((i) => ({ ...i, id: randomUUID() })),
  })
  for (const published of [false, true]) {
    if (published) expect((await store.publish(id, values)).ok).toBe(true)
    const editor = await store.getEditor(id)
    if (editor?.kind !== "active") throw new Error()
    expect(editor.images).toEqual((await store.getSupplierSettings()).images)
    const book = new Workbook()
    await book.xlsx.load(
      await renderQuoteExcel(
        values,
        info,
        editor.quote.documentNumber,
        editor.images
      )
    )
    expect(book.worksheets).toHaveLength(2)
    for (const sheet of book.worksheets) {
      expect(sheet.getImages()).toHaveLength(2)
      expect(sheet.getCell("B7").result).toBe(110)
      expect(sheet.getCell("K5").value).toBe(0.1)
      expect(sheet.getRow(16).hidden).toBe(true)
      expect(sheet.getCell("C17").formula).not.toContain("General")
    }
  }
})

it("이미지 기능 도입 전에 발행한 견적에 새 이미지가 섞이지 않습니다", async () => {
  const info = { ...(await store.getSupplier()), companyName: "예시" }
  await store.saveSupplier(info)
  const { id, values } = await draft()
  const result = await store.publish(id, values)
  if (!result.ok || !result.shareToken) throw new Error()
  await store.saveSupplier(info, { seal: await fixture(20, 20) })
  expect(await store.getEditor(id)).toMatchObject({ images: noImages })
  expect(await store.getCustomerQuote(result.shareToken)).not.toHaveProperty(
    "quote.images"
  )
})

it("검사에 실패하면 회사 정보와 이미지 모두 변경하지 않습니다", async () => {
  const info = await store.getSupplier()
  for (const seal of [
    "https://example.invalid/seal.png",
    pngPrefix + "ZmFrZQ==",
    await fixture(257, 1),
  ]) {
    const result = await store.saveSupplier(
      { ...info, companyName: "변경 시도" },
      { logo: await fixture(8, 4), seal }
    )
    expect(result.ok).toBe(false)
    expect(await store.getSupplierSettings()).toMatchObject({
      supplier: info,
      images: noImages,
    })
  }
})
