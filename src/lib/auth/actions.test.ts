import { beforeEach, expect, it, vi } from "vitest"

import { signOut } from "./actions"

const { authSignOut, store } = vi.hoisted(() => ({
  authSignOut: vi.fn(),
  store: { delete: vi.fn() },
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("next/headers", () => ({
  cookies: async () => store,
  headers: vi.fn(),
}))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))
vi.mock("./session", () => ({}))
vi.mock("./recheck", () => ({ recheckCookie: "recheck" }))
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseClient: async () => ({ auth: { signOut: authSignOut } }),
}))

beforeEach(() => vi.resetAllMocks())

it("폐기 요청이 실패해도 이 기기의 로그아웃을 마무리한다", async () => {
  authSignOut.mockResolvedValue({ error: new Error("network") })
  expect(await signOut()).toEqual({ ok: true })
  expect(authSignOut).toHaveBeenCalledWith({ scope: "local" })
  expect(store.delete).toHaveBeenCalledWith("recheck")
})
