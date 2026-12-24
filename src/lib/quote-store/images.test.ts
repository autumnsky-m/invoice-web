import { randomUUID } from "node:crypto"
import sharp from "sharp"
import { beforeEach, expect, it, vi } from "vitest"
import { noImages, pngPrefix } from "@/lib/supplier-images"
import { emptySupplier } from "../../../tests/quote-fixture"
import { readImages, uploadImages, pruneImages } from "./images"
import { saveSupplier } from "./supplier"

const { upload, download, remove, rpc, current, unused } = vi.hoisted(() => ({
  upload: vi.fn(),
  download: vi.fn(),
  remove: vi.fn(),
  rpc: vi.fn(),
  current: vi.fn(),
  unused: vi.fn(),
}))
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: unused,
    storage: { from: () => ({ upload, download, remove }) },
  }),
}))
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseClient: async () => ({
    rpc,
    from: () => ({ select: () => ({ eq: () => ({ single: current }) }) }),
  }),
}))

const row = {
  company_name: "",
  business_number: "",
  business_item: "",
  business_type: "",
  phone: "",
  fax: "",
  address: "",
  representative: "",
  logo_id: null,
  seal_id: null,
  revision: 1,
  updated_at: "2026-12-24T00:00:00Z",
}
beforeEach(() => {
  vi.resetAllMocks()
  current.mockResolvedValue({ data: row })
  upload.mockResolvedValue({ error: null })
  remove.mockResolvedValue({ error: null })
  unused.mockResolvedValue({ data: [] })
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

it("이미지가 없으면 비공개 저장소를 호출하지 않는다", async () => {
  expect(await readImages()).toEqual(noImages)
  expect(download).not.toHaveBeenCalled()
})
it("크기와 형식이 올바른 PNG만 새 경로에 업로드하고 생략과 삭제를 구분한다", async () => {
  const ids = await uploadImages({ seal: await fixture(8, 8) })
  expect(ids).not.toHaveProperty("logo")
  expect(upload).toHaveBeenCalledWith(
    "seal/" + ids.seal + ".png",
    expect.any(Buffer),
    { contentType: "image/png", upsert: false }
  )
  expect(await uploadImages({ logo: null })).toEqual({ logo: null })
  await expect(uploadImages({ logo: await fixture(481, 1) })).rejects.toThrow()
  await expect(uploadImages({ seal: "invalid" })).rejects.toThrow()
  expect(upload).toHaveBeenCalledTimes(1)
})
it("두 번째 이미지 오류는 이번 요청에서 올린 파일만 정리한다", async () => {
  await expect(
    uploadImages({ logo: await fixture(9, 9), seal: await fixture(257, 1) })
  ).rejects.toThrow()
  expect(remove).toHaveBeenCalledExactlyOnceWith([upload.mock.calls[0][0]])
})
it("다른 회원의 저장을 확인하면 업로드도 하지 않는다", async () => {
  expect(
    await saveSupplier(emptySupplier, 2, { seal: await fixture(10, 10) })
  ).toEqual({ ok: false, reason: "supplier_conflict" })
  expect(upload).not.toHaveBeenCalled()
})
it("이미지 교체 도중 버전 충돌 시 새 파일만 지운다", async () => {
  rpc.mockResolvedValueOnce({
    data: { ok: false, reason: "supplier_conflict" },
  })
  expect(
    (await saveSupplier(emptySupplier, 1, { logo: await fixture(8, 8) })).ok
  ).toBe(false)
  expect(remove).toHaveBeenCalledExactlyOnceWith([upload.mock.calls[0][0]])
})
it("응답이 유실되면 다시 읽은 버전과 이미지로 저장을 확인해 새 파일을 보호한다", async () => {
  rpc.mockImplementation(async (_name, args) => {
    current.mockResolvedValue({
      data: { ...row, revision: 2, seal_id: args.p_images.seal },
    })
    throw new Error("network")
  })
  expect(
    await saveSupplier(emptySupplier, 1, { seal: await fixture(8, 8) })
  ).toMatchObject({ ok: true, revision: 2 })
  expect(remove).not.toHaveBeenCalled()
})
it("미사용 목록에 있는 비공개 경로만 정리한다", async () => {
  const path = "logo/" + randomUUID() + ".png"
  unused.mockResolvedValue({ data: [{ path }] })
  await pruneImages()
  expect(unused).toHaveBeenCalledWith("unused_supplier_images")
  expect(remove).toHaveBeenCalledExactlyOnceWith([path])
})

it("데이터베이스가 쓰기를 거절한 경우 요청에서 올린 파일만 정리한다", async () => {
  rpc.mockResolvedValueOnce({ error: { code: "42501" } })
  expect(
    (await saveSupplier(emptySupplier, 1, { seal: await fixture(6, 6) })).ok
  ).toBe(false)
  expect(remove).toHaveBeenCalledExactlyOnceWith([upload.mock.calls[0][0]])
})
it("저장 여부가 아직 불명확하면 업로드를 삭제하지 않는다", async () => {
  rpc.mockRejectedValueOnce(new Error("network"))
  expect(
    (await saveSupplier(emptySupplier, 1, { seal: await fixture(6, 6) })).ok
  ).toBe(false)
  expect(remove).not.toHaveBeenCalled()
})
