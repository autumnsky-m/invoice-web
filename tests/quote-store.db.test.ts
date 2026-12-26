import { randomUUID } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import sharp from "sharp"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { quoteStore as store } from "@/lib/quote-store/store"
import { pngPrefix } from "@/lib/supplier-images"
import type { Database } from "@/lib/supabase/database.types"
import { body, emptySupplier } from "./quote-fixture"

// 별도 시험 프로젝트와 승인된 시험 계정에서만 실행합니다. 운영자 쿠키나 .env.local을 재사용하지 않습니다.
const env = process.env
const enabled = env.RUN_QUOTE_DB_TESTS === "1"
function testClient(secret = false) {
  const url = env.QUOTE_TEST_URL
  const key = secret
    ? env.QUOTE_TEST_SECRET_KEY
    : env.QUOTE_TEST_PUBLISHABLE_KEY
  const token = env.QUOTE_TEST_ACCESS_TOKEN
  if (!enabled || !url || !token || !key)
    throw new Error("시험용 Supabase 접속 설정을 확인하세요.")
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(!secret && { accessToken: async () => token }),
  })
}
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseClient: async () => testClient(),
}))
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => testClient(true),
}))

const ids = new Set<string>()
const folder = "검증 " + randomUUID()
let supplierRevision = 0
let ownFolder = false
async function create() {
  const q = await store.createQuote()
  ids.add(q.id)
  return q
}
async function supplier(companyName: string, seal?: string | null) {
  const result = await store.saveSupplier(
    { ...emptySupplier, companyName },
    supplierRevision,
    seal === undefined ? {} : { seal }
  )
  if (!result.ok) throw new Error("공급자 저장 실패")
  supplierRevision = result.revision
}
beforeAll(async () => {
  if (!enabled)
    throw new Error("전용 시험 환경에서 RUN_QUOTE_DB_TESTS=1로 실행하세요.")
  const { data, error } = await testClient().rpc("my_membership")
  if (
    error ||
    !data ||
    typeof data !== "object" ||
    !("status" in data) ||
    data.status !== "approved"
  )
    throw new Error("승인된 시험 회원이 필요합니다.")
  const projects = await store.listProjects()
  const state = await store.getSupplierSettings()
  if (
    Object.values(state.supplier).some(Boolean) ||
    Object.values(state.images).some(Boolean) ||
    projects.quotes.length ||
    projects.manualFolders.length ||
    (await store.listTrash()).trash.length
  )
    throw new Error("비어 있는 전용 시험 프로젝트에서만 실행하세요.")
  supplierRevision = state.supplierRevision
  await supplier("검증용 법인")
})
async function purge(id: string) {
  const q = await store.getQuote(id)
  if (q?.status === "published")
    expect((await store.unpublish(id, q.revision)).ok).toBe(true)
  if (q) expect((await store.moveToTrash({ kind: "quote", id })).ok).toBe(true)
  const { trash } = await store.listTrash()
  const batch = trash.find((b) => b.quotes.some((row) => row.id === id))
  if (batch)
    expect(
      (await store.purge({ kind: "quote", batchId: batch.id, quoteId: id })).ok
    ).toBe(true)
  ids.delete(id)
}
afterAll(async () => {
  if (!supplierRevision) return
  for (const id of ids) await purge(id)
  if (ownFolder) {
    const { manualFolders } = await store.listProjects()
    const manual = manualFolders.find((f) => f.name === folder)
    if (manual)
      await store.moveToTrash({
        kind: "folder",
        name: folder,
        version: manual.version,
        quoteIds: [],
      })
    for (const b of (await store.listTrash()).trash)
      if (b.folder === folder && !b.quotes.length)
        await store.purge({ kind: "batch", batchId: b.id, count: 0 })
  }
  await supplier("", null)
  const remaining = await store.listProjects()
  expect(remaining.quotes).toHaveLength(0)
  expect(remaining.manualFolders).toHaveLength(0)
  expect((await store.listTrash()).trash).toHaveLength(0)
})
it("손대지 않은 빈 견적은 다시 열고 제외한 견적은 새로 만든다", async () => {
  const first = await store.createQuote([])
  ids.add(first.id)
  expect((await store.createQuote([])).id).toBe(first.id)
  const second = await store.createQuote([first.id])
  ids.add(second.id)
  expect(second.id).not.toBe(first.id)
})
it("초안, 안별 품목과 수동 금액, 복제, 별칭, 저장 충돌과 실패 시 원본을 보존한다", async () => {
  const q = await create()
  expect(q.plans).toHaveLength(1)
  expect(q.title).toBe("")
  const first = body(q)
  const item = first.plans[0].items[0]
  const values = {
    ...first,
    plans: [
      {
        ...first.plans[0],
        items: [
          item,
          {
            ...item,
            id: randomUUID(),
            position: 1,
            continuesItem: true,
            manualAmount: 0,
          },
        ],
      },
      {
        name: "2안",
        position: 1,
        id: randomUUID(),
        items: [{ ...item, id: randomUUID(), manualAmount: 900 }],
      },
    ],
  }
  const results = await Promise.all(
    [1, 2].map(() => store.saveQuote(q.id, values, q.revision))
  )
  expect(results.filter((r) => r.ok)).toHaveLength(1)
  expect(results.find((r) => !r.ok)).toMatchObject({ reason: "quote_conflict" })
  expect((await store.setAlias(q.id, "  제안  ", "")).ok).toBe(true)
  const before = await store.getQuote(q.id)
  expect(before).toMatchObject({ revision: 2, alias: "제안" })
  expect(before?.plans[0].items[1]).toMatchObject({
    manualAmount: 0,
    continuesItem: true,
  })
  const invalid = {
    ...first,
    title: "중단",
    plans: [first.plans[0], first.plans[0]],
  }
  expect((await store.saveQuote(q.id, invalid, 2)).ok).toBe(false)
  expect(await store.getQuote(q.id)).toEqual(before)
  expect((await store.listQuotes()).find((row) => row.id === q.id)?.total).toBe(
    330
  )
  const copy = await store.duplicateQuote(q.id)
  if (!copy) throw new Error()
  ids.add(copy.id)
  expect(copy.plans[0].id).not.toBe(first.plans[0].id)
  expect(copy.plans[0].items[1].manualAmount).toBe(0)
  expect(copy).toMatchObject({
    status: "draft",
    documentNumber: null,
    alias: null,
  })
})
it("동시 발행, 발행본 잠금, 고객 링크 격리, 취소와 재발행", async () => {
  const a = await create(),
    b = await create()
  const input = body(a)
  const [r, s] = await Promise.all([
    store.publish(a.id, input, 1, supplierRevision),
    store.publish(b.id, body(b), 1, supplierRevision),
  ])
  if (!r.ok || !s.ok || !r.shareToken || !s.shareToken)
    throw new Error("발행 실패")
  expect(r.documentNumber).not.toBe(s.documentNumber)
  expect(r.shareToken).not.toBe(s.shareToken)
  expect((await store.setAlias(a.id, "운영자", "")).ok).toBe(true)
  expect((await store.saveQuote(a.id, input, r.revision)).ok).toBe(false)
  expect(await store.moveToTrash({ kind: "quote", id: a.id })).toMatchObject({
    reason: "published",
  })
  const response = await store.getCustomerQuote(r.shareToken)
  expect(response.kind).toBe("ok")
  expect(JSON.stringify(response)).not.toMatch(
    /운영자|"id"|alias|manualAmount|shareToken|supplierImageIds|authorId/
  )
  expect((await store.unpublish(a.id, 1)).ok).toBe(false)
  const cancel = await store.unpublish(a.id, r.revision)
  if (!cancel.ok) throw new Error()
  expect(await store.getCustomerQuote(r.shareToken)).toEqual({
    kind: "notFound",
  })
  expect(
    await store.publish(a.id, input, cancel.revision, supplierRevision)
  ).toMatchObject({
    ok: true,
    documentNumber: r.documentNumber,
    shareToken: r.shareToken,
  })
})
it("동일 견적의 중복 발행과 발행·휴지통 경합에서 한 요청만 성공한다", async () => {
  const a = await create()
  const issue = () => store.publish(a.id, body(a), a.revision, supplierRevision)
  expect(
    (await Promise.all([issue(), issue()])).filter((r) => r.ok)
  ).toHaveLength(1)
  const b = await create()
  const results = await Promise.all([
    store.publish(b.id, body(b), b.revision, supplierRevision),
    store.moveToTrash({ kind: "quote", id: b.id }),
  ])
  expect(results.filter((r) => r.ok)).toHaveLength(1)
})
it("폴더 전체 이동, 오래된 확인, 직접 조회 안내와 부분 복원·영구 삭제", async () => {
  ownFolder = true
  expect(
    await store.createFolder(" " + folder.replace(" ", "  ") + " ")
  ).toMatchObject({ ok: true, created: true, name: folder })
  expect(await store.createFolder(folder)).toMatchObject({ created: false })
  const a = await create(),
    b = await create()
  for (const q of [a, b])
    expect(
      (await store.saveQuote(q.id, { ...body(q), title: folder }, 1)).ok
    ).toBe(true)
  const manual = (await store.listProjects()).manualFolders.find(
    (row) => row.name === folder
  )!
  const target = {
    kind: "folder" as const,
    name: folder,
    version: manual.version,
    quoteIds: [a.id, b.id],
  }
  expect(
    await store.moveToTrash({ ...target, quoteIds: [a.id] })
  ).toMatchObject({ reason: "stale" })
  const moved = await store.moveToTrash(target)
  if (!moved.ok) throw new Error()
  expect(await store.getEditor(a.id)).toEqual({
    kind: "trash",
    folderId: moved.batchId,
  })
  expect(await store.duplicateQuote(a.id)).toBeNull()
  const { trash } = await store.listTrash()
  expect(trash.find((t) => t.id === moved.batchId)?.quotes).toHaveLength(2)
  expect(
    (
      await store.restore({
        kind: "quote",
        quoteId: a.id,
        batchId: moved.batchId,
      })
    ).ok
  ).toBe(true)
  expect(
    await store.purge({ kind: "batch", batchId: moved.batchId, count: 2 })
  ).toMatchObject({ reason: "stale" })
  expect(
    (await store.purge({ kind: "batch", batchId: moved.batchId, count: 1 })).ok
  ).toBe(true)
  expect(await store.getQuote(b.id)).toBeNull()
  expect(await store.getQuote(a.id)).not.toBeNull()
})
it("공급자 변경 확인, 이미지 업로드, 발행본의 이미지 고정과 교체", async () => {
  const q = await create()
  const old = supplierRevision
  const image =
    pngPrefix +
    (
      await sharp({
        create: { width: 8, height: 8, channels: 3, background: "red" },
      })
        .png()
        .toBuffer()
    ).toString("base64")
  await supplier("다음 법인", image)
  expect(await store.publish(q.id, body(q), 1, old)).toMatchObject({
    reason: "supplier_conflict",
    latest: { supplier: { companyName: "다음 법인" } },
  })
  const result = await store.publish(q.id, body(q), 1, supplierRevision)
  if (!result.ok || !result.shareToken) throw new Error("발행 실패")
  await supplier("검증용 법인", null)
  expect(await store.getCustomerQuote(result.shareToken)).toMatchObject({
    kind: "ok",
    quote: {
      supplier: { companyName: "다음 법인" },
      images: { seal: expect.stringMatching(/^data:image/) },
    },
  })
  expect(await store.getEditor(q.id)).toMatchObject({
    kind: "active",
    supplier: { companyName: "다음 법인" },
    images: { seal: expect.stringMatching(/^data:image/) },
  })
})

it("1,001개 품목을 저장해 다시 열 때 마지막 행과 첫 안 총계를 모두 유지한다", async () => {
  const q = await create()
  const values = body(q)
  const item = values.plans[0].items[0]
  values.plans[0].items = Array.from({ length: 1001 }, (_, position) => ({
    ...item,
    id: randomUUID(),
    position,
    name: "행 " + position,
  }))
  expect((await store.saveQuote(q.id, values, 1)).ok).toBe(true)
  const read = await store.getQuote(q.id)
  expect(read?.plans[0].items).toHaveLength(1001)
  expect(read?.plans[0].items[1000].name).toBe("행 1000")
  expect((await store.listQuotes()).find((r) => r.id === q.id)?.total).toBe(
    330330
  )
})
it("같은 이름으로 다시 만든 빈 폴더에 복원하고 오래된 폴더 버전은 거절한다", async () => {
  const n = "검증 " + randomUUID()
  const createFolder = async () => {
    await store.createFolder(n)
    return (await store.listProjects()).manualFolders.find((r) => r.name === n)!
  }
  const first = await createFolder()
  const target = {
    kind: "folder" as const,
    name: n,
    version: first.version,
    quoteIds: [],
  }
  const moved = await store.moveToTrash(target)
  if (!moved.ok) throw new Error()
  const fresh = await createFolder()
  expect(fresh.version).not.toBe(first.version)
  expect(await store.moveToTrash(target)).toMatchObject({
    ok: false,
    reason: "stale",
  })
  expect(
    (await store.restore({ kind: "batch", batchId: moved.batchId, count: 0 }))
      .ok
  ).toBe(true)
  expect(
    (await store.listProjects()).manualFolders.filter((r) => r.name === n)
  ).toEqual([fresh])
  const clean = await store.moveToTrash({ ...target, version: fresh.version })
  if (!clean.ok) throw new Error()
  expect(
    (await store.purge({ kind: "batch", batchId: clean.batchId, count: 0 })).ok
  ).toBe(true)
})
