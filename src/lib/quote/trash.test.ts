import fs from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { createQuoteStore } from "@/lib/quote-store/store"
import { quoteFormSchema } from "@/lib/validations/quote"

import { expiresAt, type MoveTarget } from "./trash"

const start = Date.parse("2026-12-22T17:22:10.023+09:00")
const deadline = Date.parse("2027-01-21T17:22:10.023+09:00")
const stale = { ok: false, reason: "stale" }
const name = "겨울 전시"
let now: number
let dir: string
let store: ReturnType<typeof createQuoteStore>

function reopen() {
  return createQuoteStore({ dir, now: () => new Date(now) })
}

beforeEach(async () => {
  dir = await fs.mkdtemp(join(tmpdir(), "quote-trash-test-"))
  now = start
  store = reopen()
})
afterEach(async () => {
  vi.restoreAllMocks()
  await fs.rm(join(dir, "store.json"), { force: true })
  await fs.rmdir(dir)
})

async function create(title = name) {
  const quote = await store.createQuote()
  const values = {
    ...quoteFormSchema.parse(quote),
    title,
    clientName: "가상 재단",
  }
  expect(await store.saveQuote(quote.id, values)).toEqual({ ok: true })
  return quote.id
}
function folder(quoteIds: string[], version: string | null = null): MoveTarget {
  return { kind: "folder", name, quoteIds, version }
}
async function move(target: MoveTarget) {
  const moved = await store.moveToTrash(target)
  if (!moved.ok) throw new Error("이동 실패")
  return {
    kind: "batch" as const,
    batchId: moved.batchId,
    count: moved.quoteIds.length,
  }
}
function child(batch: { batchId: string }, quoteId: string) {
  return { kind: "quote" as const, batchId: batch.batchId, quoteId }
}

describe("프로젝트 휴지통", () => {
  it("미분류 견적은 재시작해도 일반 목록에서 빠지고 실행 취소 시 별칭과 함께 돌아온다", async () => {
    const q = await store.createQuote()
    await store.setAlias(q.id, "평면도")
    const batch = await move({ kind: "quote", id: q.id })
    store = reopen()
    expect(await store.getEditor(q.id)).toEqual({
      kind: "trash",
      folderId: null,
    })
    expect(await store.listProjects()).toEqual({
      quotes: [],
      manualFolders: [],
    })
    const view = await store.listTrash()
    expect(view.trash).toMatchObject([
      {
        deletedAt: start,
        actor: "로컬 운영자",
        quotes: [{ id: q.id, alias: "평면도" }],
      },
    ])
    expect(await store.restore(batch)).toMatchObject({ ok: true })
    expect(await store.getQuote(q.id)).toEqual({ ...q, alias: "평면도" })
    expect((await store.listTrash()).trash).toEqual([])
  })

  it("이동 대상이 달라지면 다른 탭의 이전 확인 요청을 거절한다", async () => {
    const a = await create()
    const b = await create(" 겨울   전시 ")
    for (const ids of [[a], [a, a], [a, b, b]]) {
      expect(await store.moveToTrash(folder(ids))).toEqual(stale)
    }
    const batch = await move(folder([a, b]))
    expect(await store.getEditor(a)).toEqual({
      kind: "trash",
      folderId: batch.batchId,
    })
    expect(await store.restore(child(batch, a))).toMatchObject({ ok: true })
    expect(await store.purge(batch)).toEqual(stale)
    expect((await store.listTrash()).trash[0].quotes.map((q) => q.id)).toEqual([
      b,
    ])
    expect(await store.purge(child(batch, a))).toEqual(stale)
  })

  it("부분 복원한 견적은 나머지 영구 삭제와 분리하고 원래 만료 시각을 유지한다", async () => {
    const a = await create()
    const b = await create()
    const batch = await move(folder([a, b]))
    now += 200
    await store.restore(child(batch, a))
    const remaining = (await store.listTrash()).trash[0]
    expect(expiresAt(remaining)).toBe(deadline)
    expect(remaining.quotes.map((q) => q.id)).toEqual([b])
    expect(await store.purge({ ...batch, count: 1 })).toMatchObject({
      ok: true,
    })
    expect((await store.listQuotes()).map((q) => q.id)).toEqual([a])
    expect(await store.getEditor(b)).toBeNull()
    expect((await store.listTrash()).trash).toEqual([])
  })

  it.each([true, false])(
    "마지막 견적을 개별 처리할 때 직접 만든 폴더만 유지한다 (직접 생성 %s)",
    async (manual) => {
      if (manual) await store.createFolder(name)
      const id = await create()
      const version = (await store.listProjects()).manualFolders[0]?.version
      const batch = await move(folder([id], version))
      await store.purge(child(batch, id))
      expect((await store.listTrash()).trash).toHaveLength(manual ? 1 : 0)
      expect(
        (await store.listProjects()).manualFolders.map((f) => f.name)
      ).toEqual([])
      await store.restore({ ...batch, count: 0 })
      expect(
        (await store.listProjects()).manualFolders.map((f) => f.name)
      ).toEqual(manual ? [name] : [])
      expect(await store.getQuote(id)).toBeNull()
    }
  )

  it("빈 폴더를 이동한 뒤 같은 이름으로 다시 만든 폴더는 복원·영구 삭제로 덮어쓰지 않는다", async () => {
    await store.createFolder(name)
    const previous = folder(
      [],
      (await store.listProjects()).manualFolders[0].version
    )
    const original = await move(previous)
    await store.createFolder(name)
    expect(await store.moveToTrash(previous)).toEqual(stale)
    const second = await move(
      folder([], (await store.listProjects()).manualFolders[0].version)
    )
    await store.createFolder(name)
    const id = await create()
    expect((await store.listTrash()).activeNames).toEqual([name])
    await store.restore(original)
    await store.purge(second)
    expect(
      (await store.listProjects()).manualFolders.map((f) => f.name)
    ).toEqual([name])
    expect(await store.getQuote(id)).not.toBeNull()
    expect((await store.listTrash()).trash).toEqual([])
  })

  it("같은 이름의 새 폴더에 합쳐도 별도로 이동한 견적은 복원하지 않는다", async () => {
    const a = await create()
    const b = await create()
    const first = await move({ kind: "quote", id: a })
    expect(await store.createFolder(name)).toMatchObject({ created: false })
    const second = await move(folder([b]))
    expect(await store.createFolder(name)).toMatchObject({ created: true })
    const c = await create()
    store = reopen()
    expect(await store.restore(second)).toMatchObject({ ok: true })
    const projects = await store.listProjects()
    expect(projects.manualFolders.map((f) => f.name)).toEqual([name])
    expect(projects.quotes.map((q) => q.id)).toEqual([c, b])
    expect((await store.listTrash()).trash.map((t) => t.id)).toEqual([
      first.batchId,
    ])
  })

  it("복제본은 재시작과 휴지통 이동 뒤에도 원본과 구별한다", async () => {
    const id = await create()
    const copy = await store.duplicateQuote(id)
    if (!copy) throw new Error("복제 실패")
    const batch = await move({ kind: "quote", id: copy.id })
    const view = await reopen().listTrash()
    expect(view.trash[0].quotes[0].isCopy).toBe(true)
    await store.restore(batch)
    const rows = await reopen().listQuotes()
    expect(rows.find((q) => q.id === id)?.isCopy).toBeUndefined()
    expect(rows.find((q) => q.id === copy.id)?.isCopy).toBe(true)
    await store.saveQuote(copy.id, {
      ...quoteFormSchema.parse(copy),
      title: "새 행사",
    })
    expect(
      (await store.listQuotes()).find((q) => q.id === copy.id)?.isCopy
    ).toBeUndefined()
    const renamed = await move({ kind: "quote", id: copy.id })
    expect((await reopen().listTrash()).trash[0].quotes[0].isCopy).toBe(true)
    await store.restore(renamed)
    await store.saveQuote(copy.id, quoteFormSchema.parse(copy))
    expect(
      (await reopen().listQuotes()).find((q) => q.id === copy.id)?.isCopy
    ).toBe(true)
  })

  it("정확히 720시간부터 복원·삭제 요청을 거절하고 만료 묶음만 영구 삭제한다", async () => {
    const a = await create()
    const b = await create()
    const first = await move({ kind: "quote", id: a })
    now += 100
    const next = await move({ kind: "quote", id: b })
    now = deadline - 1
    expect((await store.listTrash()).trash.map((t) => t.id)).toEqual([
      next.batchId,
      first.batchId,
    ])
    now = deadline
    expect(await store.restore(first)).toEqual(stale)
    expect(await store.purge(first)).toEqual(stale)
    expect(await store.getEditor(a)).toBeNull()
    expect((await reopen().listTrash()).trash.map((t) => t.id)).toEqual([
      next.batchId,
    ])
    now = deadline + 100
    await store.getSupplier()
    now = start
    expect((await reopen().listTrash()).trash).toEqual([])
    expect(await store.getEditor(b)).toBeNull()
  })

  it("만료 직전에 복원 후 다시 이동하면 새 시각을 적용하고 이전 요청은 거절한다", async () => {
    const id = await create()
    const target = { kind: "quote" as const, id }
    const first = await move(target)
    expect(await store.moveToTrash(target)).toEqual(stale)
    now = deadline - 1
    expect(await store.restore(first)).toMatchObject({ ok: true })
    const second = await move(target)
    now = deadline
    expect(first.batchId).not.toBe(second.batchId)
    expect(await store.restore(first)).toEqual(stale)
    expect(expiresAt((await store.listTrash()).trash[0])).toBe(
      deadline + 720 * 3600000 - 1
    )
    const results = await Promise.all([
      store.restore(second),
      reopen().purge(second),
    ])
    expect(results).toMatchObject([{ ok: true }, stale])
    expect(await store.getQuote(id)).not.toBeNull()
  })

  it("파일 교체에 실패하면 이동·영구 삭제 전체를 취소하고 다시 시도할 수 있다", async () => {
    const id = await create()
    const target = folder([id])
    const write = vi.spyOn(fs, "rename")
    write.mockRejectedValueOnce(new Error("잠금"))
    await expect(store.moveToTrash(target)).rejects.toThrow("잠금")
    expect(await store.getQuote(id)).not.toBeNull()
    const batch = await move(target)
    write.mockRejectedValueOnce(new Error("잠금"))
    await expect(store.purge(batch)).rejects.toThrow("잠금")
    expect((await store.listTrash()).trash).toHaveLength(1)
    expect(await store.purge(batch)).toMatchObject({ ok: true })
  })
})
