import { randomUUID } from "node:crypto"
import { beforeEach, expect, it, vi } from "vitest"

import { POST } from "./route"

const viewer = vi.hoisted(() => vi.fn())
vi.mock("@/lib/auth/session", () => ({ getViewer: viewer }))
const rpc = vi.hoisted(() => vi.fn())
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseClient: async () => ({ rpc }),
}))

const id = randomUUID()
const tab = randomUUID()
const photoId = randomUUID()

beforeEach(() => {
  vi.clearAllMocks()
  viewer.mockResolvedValue({ status: "approved" })
})

function post(body: unknown, quoteId: string = id, type = "application/json") {
  return POST(
    new Request(`http://localhost/quotes/${quoteId}/presence`, {
      method: "POST",
      headers: { "Content-Type": type },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: quoteId }) }
  )
}

it("승인되지 않았거나 잘못된 요청은 저장소에 접근하지 않는다", async () => {
  viewer.mockResolvedValueOnce({ status: "applicant" })
  expect((await post({ tab })).status).toBe(403)
  viewer.mockResolvedValueOnce({ status: "unavailable" })
  expect((await post({ tab })).status).toBe(503)
  expect((await post({ tab }, "new")).status).toBe(404)
  expect((await post({ tab }, id, "text/plain")).status).toBe(415)
  expect((await post({ tab: "1" })).status).toBe(400)
  expect((await post({ tab, extra: true })).status).toBe(400)
  expect(rpc).not.toHaveBeenCalled()
})

it("사진 식별자를 회원 전용 주소로 바꾸고 캐시와 검색을 막는다", async () => {
  rpc.mockResolvedValueOnce({
    data: {
      state: "active",
      revision: 2,
      status: "draft",
      changedBy: { name: "검토 회원", isSelf: false },
      viewers: [
        { key: "a", name: "가", photoId },
        { key: "b", name: "나", photoId: null },
      ],
    },
    error: null,
  })
  const response = await post({ tab })
  expect(response.status).toBe(200)
  expect(response.headers.get("Cache-Control")).toContain("no-store")
  expect(response.headers.get("X-Robots-Tag")).toBe("noindex")
  expect((await response.json()).viewers).toEqual([
    { key: "a", name: "가", photo: `/account/photo/${photoId}` },
    { key: "b", name: "나", photo: null },
  ])
  expect(rpc).toHaveBeenCalledWith("watch_quote", { p_id: id, p_tab: tab })
})

it("휴지통 상태를 그대로 전달한다", async () => {
  rpc.mockResolvedValueOnce({
    data: { state: "trash", changedBy: null },
    error: null,
  })
  expect(await (await post({ tab })).json()).toEqual({
    state: "trash",
    changedBy: null,
  })
})

it("화면을 나가면 자신의 열람 기록만 지운다", async () => {
  rpc.mockResolvedValueOnce({ data: null, error: null })
  expect((await post({ tab, leave: true })).status).toBe(204)
  expect(rpc).toHaveBeenCalledWith("leave_quote", { p_tab: tab })
})

it("저장소 오류의 원문을 내보내지 않는다", async () => {
  rpc.mockResolvedValueOnce({ data: null, error: { message: "private" } })
  const response = await post({ tab })
  expect(response.status).toBe(503)
  expect(await response.text()).toBe("")
})
