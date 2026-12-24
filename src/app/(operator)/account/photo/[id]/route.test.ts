import { beforeEach, expect, it, vi } from "vitest"
import { GET } from "./route"

const { rpc, resolvePath, download } = vi.hoisted(() => ({
  rpc: vi.fn(),
  resolvePath: vi.fn(),
  download: vi.fn(),
}))
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseClient: async () => ({ rpc }),
}))
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: resolvePath,
    storage: { from: () => ({ download }) },
  }),
}))
const photo = "38f6b08c-993a-4422-b6a1-97f2de15efc7"
const get = (id = photo) =>
  GET(new Request("http://localhost/account/photo/" + id), {
    params: Promise.resolve({ id }),
  })
beforeEach(() => vi.resetAllMocks())
it("권한 확인 실패 시 저장 경로를 조회하지 않는다", async () => {
  rpc.mockResolvedValue({ data: false })
  expect((await get("invalid")).status).toBe(404)
  expect(rpc).not.toHaveBeenCalled()
  expect((await get()).status).toBe(404)
  expect(resolvePath).not.toHaveBeenCalled()
  expect(download).not.toHaveBeenCalled()
})
it("현재 사진만 인증한 브라우저로 전달하고 경로와 캐시를 남기지 않는다", async () => {
  rpc.mockResolvedValue({ data: true })
  resolvePath.mockResolvedValue({ data: "private/path.webp" })
  download.mockResolvedValue({ data: new Blob(["photo"]) })
  const response = await get()
  expect(rpc).toHaveBeenCalledExactlyOnceWith("profile_photo_visible", {
    p_photo: photo,
  })
  expect(resolvePath).toHaveBeenCalledExactlyOnceWith("profile_photo_path", {
    p_photo: photo,
  })
  expect(response.headers.get("Cache-Control")).toBe("private, no-store")
  expect(response.headers.get("Content-Type")).toBe("image/webp")
  expect(await response.text()).toBe("photo")
})
