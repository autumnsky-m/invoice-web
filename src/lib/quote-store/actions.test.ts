import { randomUUID } from "node:crypto"
import fs from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { revalidatePath } from "next/cache"

import { quoteFormSchema } from "@/lib/validations/quote"

import {
  moveToTrashAction,
  restoreAction,
  purgeAction,
  createFolderAction,
  createQuoteAction,
  duplicateQuoteAction,
  saveQuoteAction,
  publishQuoteAction,
  unpublishQuoteAction,
  saveSupplierAction,
  setAliasAction,
} from "./actions"
import { createQuoteStore, quoteStore } from "./store"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("./store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./store")>()),
  quoteStore: {
    moveToTrash: vi.fn(),
    restore: vi.fn(),
    purge: vi.fn(),
    createFolder: vi.fn(),
    setAlias: vi.fn(),
    saveSupplier: vi.fn(),
    createQuote: vi.fn(),
    duplicateQuote: vi.fn(),
    saveQuote: vi.fn(),
    publish: vi.fn(),
    unpublish: vi.fn(),
  },
}))

let dir: string
let store: ReturnType<typeof createQuoteStore>
const failed = { ok: false, reason: "failed" }

beforeEach(async () => {
  dir = await fs.mkdtemp(join(tmpdir(), "quote-actions-test-"))
  store = createQuoteStore({ dir })
  vi.mocked(quoteStore.moveToTrash).mockImplementation(store.moveToTrash)
  vi.mocked(quoteStore.restore).mockImplementation(store.restore)
  vi.mocked(quoteStore.purge).mockImplementation(store.purge)
  vi.mocked(quoteStore.createFolder).mockImplementation(store.createFolder)
  vi.mocked(quoteStore.setAlias).mockImplementation(store.setAlias)
  vi.mocked(quoteStore.saveSupplier).mockImplementation(store.saveSupplier)
  vi.mocked(quoteStore.createQuote).mockImplementation(store.createQuote)
  vi.mocked(quoteStore.duplicateQuote).mockImplementation(store.duplicateQuote)
  vi.mocked(quoteStore.saveQuote).mockImplementation(store.saveQuote)
  vi.mocked(quoteStore.publish).mockImplementation(store.publish)
  vi.mocked(quoteStore.unpublish).mockImplementation(store.unpublish)
})

afterEach(async () => {
  vi.clearAllMocks()
  await fs.rm(join(dir, "store.json"), { force: true })
  await fs.rmdir(dir)
})

describe("견적 서버 액션", () => {
  it("발행과 취소는 서버에서 검증하고 성공 시 목록과 작성 화면만 갱신한다", async () => {
    const quote = await store.createQuote()
    const { id } = quote
    const input = {
      ...quoteFormSchema.parse(quote),
      title: "가상 행사",
      clientName: "테스트",
      plans: [
        {
          ...quote.plans[0],
          items: [
            {
              id: randomUUID(),
              position: 0,
              name: "가상 품목",
              category: "운영",
              description: "",
              quantity: 1,
              days: 2,
              unitPrice: 300,
              note: "",
              excluded: false,
            },
          ],
        },
      ],
      shareToken: "f".repeat(48),
      documentNumber: "임의 번호",
      supplierSnapshot: { companyName: "임의 법인" },
    }
    expect(await publishQuoteAction("new", input)).toEqual(failed)
    expect(await publishQuoteAction(id, { ...input, plans: [] })).toEqual(
      failed
    )
    expect(await unpublishQuoteAction("new")).toEqual(failed)
    expect(quoteStore.publish).not.toHaveBeenCalled()
    expect(quoteStore.unpublish).not.toHaveBeenCalled()
    expect(await publishQuoteAction(id, input)).toMatchObject({
      ok: false,
      fields: [{ path: "supplier.companyName" }],
    })
    expect(revalidatePath).not.toHaveBeenCalled()
    await store.saveSupplier({
      ...(await store.getSupplier()),
      companyName: "공통 공급자",
    })
    expect(await publishQuoteAction(id, input)).toEqual({ ok: true })
    expect(quoteStore.publish).toHaveBeenCalledWith(
      id,
      quoteFormSchema.parse(input)
    )
    expect(await store.getQuote(id)).toMatchObject({
      status: "published",
      supplierSnapshot: { companyName: "공통 공급자" },
    })
    expect(await saveQuoteAction(id, input)).toEqual(failed)
    expect(await publishQuoteAction(id, input)).toEqual(failed)
    expect(await unpublishQuoteAction(id)).toEqual({ ok: true })
    expect(await unpublishQuoteAction(id)).toEqual(failed)
    expect(revalidatePath).toHaveBeenCalledTimes(4)
    expect(revalidatePath).toHaveBeenCalledWith("/quotes")
    expect(revalidatePath).toHaveBeenCalledWith(`/quotes/${id}`)
  })

  it("발행·취소 저장소 장애는 내부 메시지를 보내지 않고 실패로 돌려준다", async () => {
    const quote = await store.createQuote()
    vi.mocked(quoteStore.publish).mockRejectedValueOnce(new Error("예시 오류"))
    vi.mocked(quoteStore.unpublish).mockRejectedValueOnce(
      new Error("예시 오류")
    )
    expect(
      await publishQuoteAction(quote.id, quoteFormSchema.parse(quote))
    ).toEqual(failed)
    expect(await unpublishQuoteAction(quote.id)).toEqual(failed)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("폴더와 별칭·공급자 정보를 저장한 뒤 관련 화면을 갱신한다", async () => {
    const quote = await store.createQuote()
    expect(await createFolderAction(" 새   폴더 ")).toEqual({
      ok: true,
      name: "새 폴더",
      created: true,
    })
    expect(await setAliasAction(quote.id, "제안서")).toEqual({ ok: true })
    const supplier = await store.getSupplier()
    const input = { ...supplier, id: 5, updatedAt: "잘못된 시각" }
    expect(await saveSupplierAction(input)).toEqual({ ok: true })
    expect(quoteStore.saveSupplier).toHaveBeenCalledWith(supplier)
    for (const path of [
      "/quotes",
      "/trash",
      "/supplier",
      `/quotes/${quote.id}`,
    ])
      expect(revalidatePath).toHaveBeenCalledWith(path)
    expect(revalidatePath).toHaveBeenCalledWith("/quotes/[id]", "page")
  })

  it("승인되지 않은 계정은 공급자 이미지와 정보를 변경할 수 없다", async () => {
    vi.stubEnv("ACCOUNT_PREVIEW_MEMBER", "unknown")
    try {
      const supplier = await store.getSupplier()
      expect(await saveSupplierAction(supplier, { seal: null })).toEqual(failed)
      expect(quoteStore.saveSupplier).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it("잘못된 폴더명·별칭·공급자 형식은 저장소에 전달하지 않는다", async () => {
    expect(await createFolderAction("  ")).toEqual(failed)
    expect(await setAliasAction("없음", "별칭")).toEqual(failed)
    expect(await setAliasAction(randomUUID(), 5 as unknown as string)).toEqual(
      failed
    )
    expect(
      await saveSupplierAction({
        ...(await store.getSupplier()),
        fax: "02)123",
      })
    ).toEqual(failed)
    expect(quoteStore.createFolder).not.toHaveBeenCalled()
    expect(quoteStore.setAlias).not.toHaveBeenCalled()
    expect(quoteStore.saveSupplier).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("새 견적과 복제본은 저장 후 ID만 반환하고 목록을 갱신한다", async () => {
    const created = await createQuoteAction()
    const [original] = await store.listQuotes()
    expect(created).toStrictEqual({ ok: true, id: original.id })
    const copy = await duplicateQuoteAction(original.id)
    const rows = await store.listQuotes()
    expect(rows).toHaveLength(2)
    expect(copy).toStrictEqual({ ok: true, id: rows[0].id })
    expect(copy).not.toEqual(created)
    expect(revalidatePath).toHaveBeenCalledTimes(2)
    expect(revalidatePath).toHaveBeenCalledWith("/quotes")
  })

  it("견적 양식에 포함되지 않은 작성자·상태·별칭을 무시하고 저장한 화면과 목록을 갱신한다", async () => {
    const original = await store.createQuote()
    const values = {
      ...quoteFormSchema.parse(original),
      title: "가상 행사",
      clientName: "가상 기관",
    }
    const input = {
      ...values,
      authorId: "other",
      status: "published",
      alias: "별칭",
    }
    expect(await saveQuoteAction(original.id, input)).toEqual({ ok: true })
    expect(quoteStore.saveQuote).toHaveBeenCalledWith(original.id, values)
    expect(await store.getQuote(original.id)).toMatchObject({
      ...values,
      authorId: original.authorId,
      status: "draft",
      alias: null,
    })
    expect(revalidatePath).toHaveBeenCalledWith("/quotes")
    expect(revalidatePath).toHaveBeenCalledWith(`/quotes/${original.id}`)
  })

  it("예시 주소나 잘못된 양식은 저장소에 전달하지 않는다", async () => {
    const original = await store.createQuote()
    const values = quoteFormSchema.parse(original)
    expect(await duplicateQuoteAction("new")).toEqual(failed)
    expect(await saveQuoteAction("draft", values)).toEqual(failed)
    expect(
      await saveQuoteAction(original.id, { ...values, plans: [] })
    ).toEqual(failed)
    expect(quoteStore.duplicateQuote).not.toHaveBeenCalled()
    expect(quoteStore.saveQuote).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("필수 칸 7개가 비면 각 칸의 안내를 돌려주고 저장 전 상태를 유지한다", async () => {
    const original = await store.createQuote()
    const values = {
      ...quoteFormSchema.parse(original),
      issueDate: "",
      validDays: null,
      managementRate: null,
      profitRate: null,
      roundingUnit: null,
    }
    const result = await saveQuoteAction(original.id, values)
    expect(result).toMatchObject({
      ok: false,
      reason: "missing",
      fields: expect.arrayContaining([
        expect.objectContaining({ path: "title" }),
      ]),
    })
    if (!result.ok && result.reason === "missing")
      expect(result.fields).toHaveLength(7)
    expect(await store.getQuote(original.id)).toEqual(original)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("없는 견적의 복제·저장을 거절하며 빈 견적을 추가하지 않는다", async () => {
    const original = await store.createQuote()
    const id = randomUUID()
    expect(await duplicateQuoteAction(id)).toEqual(failed)
    expect(await saveQuoteAction(id, quoteFormSchema.parse(original))).toEqual(
      failed
    )
    expect(await store.listQuotes()).toHaveLength(1)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("저장소 오류의 세부 정보를 노출하지 않고 실패한 화면을 갱신하지 않는다", async () => {
    const original = await store.createQuote()
    const error = new Error("시험용 내부 오류")
    vi.mocked(quoteStore.createFolder).mockRejectedValueOnce(error)
    vi.mocked(quoteStore.setAlias).mockRejectedValueOnce(error)
    vi.mocked(quoteStore.saveSupplier).mockRejectedValueOnce(error)
    expect(await createFolderAction("새 폴더")).toEqual(failed)
    expect(await setAliasAction(original.id, "별칭")).toEqual(failed)
    expect(await saveSupplierAction(await store.getSupplier())).toEqual(failed)
    vi.mocked(quoteStore.createQuote).mockRejectedValueOnce(error)
    vi.mocked(quoteStore.duplicateQuote).mockRejectedValueOnce(error)
    vi.mocked(quoteStore.saveQuote).mockRejectedValueOnce(error)
    expect(await createQuoteAction()).toEqual(failed)
    expect(await duplicateQuoteAction(original.id)).toEqual(failed)
    expect(
      await saveQuoteAction(original.id, quoteFormSchema.parse(original))
    ).toEqual(failed)
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})

describe("휴지통 서버 액션", () => {
  it("클라이언트의 처리자와 시각, 불분명한 삭제 범위, 잘못된 식별자를 거절한다", async () => {
    const invalid = {
      kind: "quote" as const,
      id: randomUUID(),
      deletedBy: "fake",
      deletedAt: 0,
    }
    expect(await moveToTrashAction(invalid)).toEqual(failed)
    expect(
      await restoreAction({ kind: "batch", batchId: "없음", count: 1 })
    ).toEqual(failed)
    const extra = {
      kind: "batch" as const,
      batchId: randomUUID(),
      count: 2,
      quoteId: randomUUID(),
    }
    expect(await purgeAction(extra)).toEqual(failed)
    expect(quoteStore.moveToTrash).not.toHaveBeenCalled()
    expect(quoteStore.restore).not.toHaveBeenCalled()
    expect(quoteStore.purge).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("저장 실패를 숨기고 성공 시 프로젝트·휴지통·작성 화면을 갱신한다", async () => {
    const quote = await store.createQuote()
    const target = { kind: "quote" as const, id: quote.id }
    vi.mocked(quoteStore.moveToTrash).mockRejectedValueOnce(
      new Error("내부 오류")
    )
    expect(await moveToTrashAction(target)).toEqual(failed)
    expect(revalidatePath).not.toHaveBeenCalled()
    const moved = await moveToTrashAction(target)
    if (!moved.ok) throw new Error("이동 실패")
    expect(revalidatePath).toHaveBeenCalledWith("/quotes")
    expect(revalidatePath).toHaveBeenCalledWith("/trash")
    expect(revalidatePath).toHaveBeenCalledWith("/quotes/[id]", "page")
    const batch = { kind: "batch" as const, batchId: moved.batchId, count: 1 }
    expect(await restoreAction(batch)).toMatchObject({ ok: true })
    expect(await purgeAction(batch)).toEqual({ ok: false, reason: "stale" })
    expect(await store.getQuote(quote.id)).toEqual(quote)
  })
})
