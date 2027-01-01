import { randomUUID } from "node:crypto"
import { sampleQuote, body, emptySupplier } from "../../../tests/quote-fixture"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { revalidatePath } from "next/cache"

import {
  moveToTrashAction,
  moveManyToTrashAction,
  resolveManyTrashAction,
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
  saveCopyAction,
  latestSupplierAction,
} from "./actions"
import { quoteStore } from "./store"

const requireMember = vi.hoisted(() => vi.fn())
vi.mock("@/lib/auth/session", () => ({ requireMember }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("./store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./store")>()),
  quoteStore: {
    moveToTrash: vi.fn(),
    restore: vi.fn(),
    purge: vi.fn(),
    pruneImages: vi.fn(),
    createFolder: vi.fn(),
    setAlias: vi.fn(),
    saveSupplier: vi.fn(),
    createQuote: vi.fn(),
    duplicateQuote: vi.fn(),
    saveQuote: vi.fn(),
    publish: vi.fn(),
    unpublish: vi.fn(),
    createCopy: vi.fn(),
  },
}))

const failed = { ok: false, reason: "failed" }
const quote = sampleQuote()
const id = quote.id
const values = body(quote)
const ok = { ok: true, revision: 2, updatedAt: quote.updatedAt } as const
beforeEach(() => {
  vi.clearAllMocks()
})
afterEach(() => {
  vi.restoreAllMocks()
})

it("발행 버전 둘을 전달하고 번호와 링크는 액션 응답에서 제외한다", async () => {
  vi.mocked(quoteStore.publish).mockResolvedValueOnce({
    ...ok,
    documentNumber: "issued",
    shareToken: "a".repeat(48),
  })
  const mixed = {
    ...values,
    shareToken: "a".repeat(48),
    status: "published",
    supplierSnapshot: {},
    authorId: "fake",
    alias: "test",
  }
  expect(await publishQuoteAction(id, mixed, 1, 3)).toEqual(ok)
  expect(quoteStore.publish).toHaveBeenCalledWith(id, values, 1, 3)
  expect(revalidatePath).toHaveBeenCalledWith("/quotes")
  expect(revalidatePath).toHaveBeenCalledWith("/quotes/" + id)
})
it("버전 누락과 잘못된 양식은 저장과 취소 전에 거절한다", async () => {
  expect(await publishQuoteAction(id, values, 0, 2)).toEqual(failed)
  expect(await publishQuoteAction(id, values, 1, Number.NaN)).toEqual(failed)
  expect(await saveQuoteAction(id, { ...values, plans: [] }, 1)).toEqual(failed)
  expect(await unpublishQuoteAction("new", 1)).toEqual(failed)
  expect(await unpublishQuoteAction(id, -1)).toEqual(failed)
  expect(quoteStore.saveQuote).not.toHaveBeenCalled()
  expect(quoteStore.publish).not.toHaveBeenCalled()
  expect(quoteStore.unpublish).not.toHaveBeenCalled()
})
it("충돌 시 화면을 갱신하지 않으며 저장소 오류를 숨긴다", async () => {
  vi.mocked(quoteStore.saveQuote).mockResolvedValueOnce({
    ok: false,
    reason: "quote_conflict",
  })
  vi.mocked(quoteStore.unpublish).mockRejectedValueOnce(new Error("private"))
  expect(await saveQuoteAction(id, values, 1)).toEqual({
    ok: false,
    reason: "quote_conflict",
  })
  expect(await unpublishQuoteAction(id, 3)).toEqual(failed)
  expect(revalidatePath).not.toHaveBeenCalled()
})
it("서버에 저장된 새 견적과 복제본의 ID만 반환한다", async () => {
  vi.mocked(quoteStore.createQuote).mockResolvedValueOnce(quote)
  vi.mocked(quoteStore.duplicateQuote)
    .mockResolvedValueOnce(quote)
    .mockResolvedValueOnce(null)
  expect(await createQuoteAction()).toEqual({ ok: true, id })
  expect(await duplicateQuoteAction(id)).toEqual({ ok: true, id })
  expect(await duplicateQuoteAction(id)).toEqual(failed)
})
it("빈 견적을 다시 쓸 때 제외할 ID만 걸러 저장소에 넘긴다", async () => {
  const drafted = randomUUID()
  vi.mocked(quoteStore.createQuote).mockResolvedValueOnce(quote)
  await createQuoteAction([drafted, "잘못된 키"])
  expect(quoteStore.createQuote).toHaveBeenCalledWith([drafted])
})
it("별칭이 그 사이에 바뀌었으면 현재 값을 돌려주고 화면을 갱신한다", async () => {
  const conflict = {
    ok: false,
    reason: "alias_conflict",
    alias: "상대 값",
  } as const
  vi.mocked(quoteStore.setAlias).mockResolvedValueOnce(conflict)
  expect(await setAliasAction(id, "내 값", "")).toEqual(conflict)
  expect(quoteStore.setAlias).toHaveBeenCalledWith(id, "내 값", "")
  expect(revalidatePath).toHaveBeenCalledWith("/quotes")
})
it("새 견적으로 저장하면 목록을 갱신하고 실패하면 갱신하지 않는다", async () => {
  vi.mocked(quoteStore.createCopy)
    .mockResolvedValueOnce({ ok: true, id })
    .mockRejectedValueOnce(new Error("private"))
  expect(await saveCopyAction(values)).toEqual({ ok: true, id })
  expect(revalidatePath).toHaveBeenCalledWith("/quotes")
  vi.mocked(revalidatePath).mockClear()
  expect(await saveCopyAction(values)).toEqual(failed)
  expect(await saveCopyAction({ ...values, plans: [] })).toEqual(failed)
  expect(revalidatePath).not.toHaveBeenCalled()
})
it("공급자 변경은 버전과 함께 전달하며 공급자 설정과 작성 화면을 갱신한다", async () => {
  vi.mocked(quoteStore.saveSupplier).mockResolvedValueOnce(ok)
  expect(await saveSupplierAction(emptySupplier, 8, { logo: null })).toEqual(ok)
  expect(quoteStore.saveSupplier).toHaveBeenCalledWith(emptySupplier, 8, {
    logo: null,
  })
  expect(revalidatePath).toHaveBeenCalledWith("/supplier")
  expect(revalidatePath).toHaveBeenCalledWith("/quotes/[id]", "page")
})
it("잘못된 폴더명·별칭·공급자 번호를 거절한다", async () => {
  expect(await createFolderAction(" ")).toEqual(failed)
  expect(await setAliasAction("new", "이름", "")).toEqual(failed)
  expect(await saveSupplierAction({ ...emptySupplier, phone: "A" }, 1)).toEqual(
    failed
  )
  expect(quoteStore.saveSupplier).not.toHaveBeenCalled()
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

  it("회의록 이동과 개별 복원·혼합 영구 삭제 후 두 목록을 갱신한다", async () => {
    const batchId = randomUUID()
    const result = {
      ok: true as const,
      batchId,
      quoteIds: [],
      minutesIds: [id],
    }
    vi.mocked(quoteStore.moveToTrash).mockResolvedValueOnce(result)
    vi.mocked(quoteStore.restore).mockResolvedValueOnce(result)
    vi.mocked(quoteStore.purge).mockResolvedValueOnce(result)
    expect(await moveToTrashAction({ kind: "minutes", id })).toEqual(result)
    expect(
      await restoreAction({ kind: "minutes", batchId, minutesId: id })
    ).toEqual(result)
    const batch = {
      kind: "batch" as const,
      batchId,
      count: 2,
      minutesIds: [id],
    }
    expect(await purgeAction(batch)).toEqual(result)
    expect(quoteStore.purge).toHaveBeenCalledWith(batch)
    expect(revalidatePath).toHaveBeenCalledWith("/minutes")
    expect(revalidatePath).toHaveBeenCalledWith("/quotes")
    expect(revalidatePath).toHaveBeenCalledWith("/trash")
  })

  it("여러 건은 순서대로 처리해 일부가 실패해도 계속하고 화면은 한 번 갱신한다", async () => {
    const ids = [randomUUID(), randomUUID(), randomUUID()]
    const moved = (quoteId: string) => ({
      ok: true as const,
      batchId: randomUUID(),
      quoteIds: [quoteId],
      minutesIds: [],
    })
    const first = moved(ids[0])
    const last = moved(ids[2])
    vi.mocked(quoteStore.moveToTrash)
      .mockResolvedValueOnce(first)
      .mockRejectedValueOnce(new Error("private"))
      .mockResolvedValueOnce(last)
    expect(
      await moveManyToTrashAction(ids.map((id) => ({ kind: "quote", id })))
    ).toEqual([first, failed, last])
    expect(
      vi.mocked(revalidatePath).mock.calls.filter(([path]) => path === "/trash")
    ).toHaveLength(1)
  })

  it("여러 건 복원과 영구 삭제는 고른 동작만 실행한다", async () => {
    const batchId = randomUUID()
    const result = {
      ok: true as const,
      batchId,
      quoteIds: [],
      minutesIds: [],
    }
    vi.mocked(quoteStore.purge).mockResolvedValue(result)
    const selections = [
      { kind: "batch" as const, batchId, count: 0 },
      { kind: "quote" as const, batchId, quoteId: randomUUID() },
    ]
    expect(await resolveManyTrashAction(selections, "purge")).toEqual([
      result,
      result,
    ])
    expect(quoteStore.purge).toHaveBeenCalledTimes(2)
    expect(quoteStore.purge).toHaveBeenLastCalledWith(selections[1], false)
    expect(quoteStore.restore).not.toHaveBeenCalled()
    expect(quoteStore.pruneImages).not.toHaveBeenCalled()
  })

  it("여러 건 영구 삭제의 이미지 정리는 한 번만 한다", async () => {
    const batchId = randomUUID()
    vi.mocked(quoteStore.purge).mockImplementation(async () => ({
      ok: true,
      batchId,
      quoteIds: [randomUUID()],
      minutesIds: [],
    }))
    await resolveManyTrashAction(
      [
        { kind: "quote", batchId, quoteId: randomUUID() },
        { kind: "quote", batchId, quoteId: randomUUID() },
      ],
      "purge"
    )
    expect(quoteStore.pruneImages).toHaveBeenCalledTimes(1)
  })

  it("목록이 비었거나 하나라도 잘못되면 아무것도 처리하지 않는다", async () => {
    const batch = { kind: "batch" as const, batchId: randomUUID(), count: 1 }
    expect(await moveManyToTrashAction([])).toBeNull()
    expect(
      await moveManyToTrashAction([
        { kind: "quote", id: randomUUID() },
        { kind: "quote", id: "없음" },
      ])
    ).toBeNull()
    expect(await resolveManyTrashAction([], "purge")).toBeNull()
    expect(
      await resolveManyTrashAction([batch], "moveToTrash" as "purge")
    ).toBeNull()
    expect(quoteStore.moveToTrash).not.toHaveBeenCalled()
    expect(quoteStore.purge).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("이동 대상이 달라졌을 때 최신 목록을 갱신한다", async () => {
    vi.mocked(quoteStore.moveToTrash).mockResolvedValueOnce({
      ok: false,
      reason: "stale",
    })
    expect(await moveToTrashAction({ kind: "quote", id })).toEqual({
      ok: false,
      reason: "stale",
    })
    expect(revalidatePath).toHaveBeenCalledWith("/trash")
    expect(revalidatePath).toHaveBeenCalledWith("/quotes")
  })
})

it("승인되지 않은 요청은 입력 검증과 저장소 접근 전에 모두 차단한다", async () => {
  const actions = [
    () => createFolderAction(""),
    () => createQuoteAction(),
    () => duplicateQuoteAction(""),
    () => setAliasAction("", "", ""),
    () => latestSupplierAction(),
    () => saveQuoteAction("", values, 1),
    () => publishQuoteAction("", values, 1, 1),
    () => unpublishQuoteAction("", 1),
    () => saveSupplierAction(emptySupplier, 1, { seal: null }),
    () => moveToTrashAction({ kind: "quote", id: "" }),
    () => restoreAction({ kind: "batch", batchId: "", count: 1 }),
    () => purgeAction({ kind: "batch", batchId: "", count: 1 }),
    () => moveManyToTrashAction([]),
    () => resolveManyTrashAction([], "purge"),
    () => saveCopyAction(values),
  ]
  for (const action of actions) {
    requireMember.mockRejectedValueOnce(new Error("접근 차단"))
    await expect(action()).rejects.toThrow("접근 차단")
  }
})
