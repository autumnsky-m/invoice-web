import sharp from "sharp"
import { beforeEach, expect, it, vi } from "vitest"
import { changeMember, saveProfile, signOutOthers } from "./lifecycle"
import { photoUrl } from "./account"

const { rpc, requireMember, requireOwner, upload, signOut, revalidatePath } =
  vi.hoisted(() => ({
    rpc: vi.fn(),
    requireMember: vi.fn(),
    requireOwner: vi.fn(),
    upload: vi.fn(),
    signOut: vi.fn(),
    revalidatePath: vi.fn(),
  }))
vi.mock("./session", () => ({ requireMember, requireOwner }))
vi.mock("next/cache", () => ({ revalidatePath }))
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseClient: async () => ({ rpc, auth: { signOut } }),
}))
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: async () => ({ error: true }),
    storage: { from: () => ({ upload }) },
  }),
}))

const id = "d0594c65-2abf-48b9-8da9-8d3efb29be4f"
const other = "079978f1-2e5c-4f9a-a591-9aba66e59081"
beforeEach(() => {
  vi.resetAllMocks()
  requireMember.mockResolvedValue({ id, role: "member", photo: null })
  requireOwner.mockResolvedValue({ id, role: "owner" })
  rpc.mockResolvedValue({ data: "ok", error: null })
  signOut.mockResolvedValue({ error: null })
  upload.mockResolvedValue({ error: null })
})

it("이름 변경은 공백을 정리하고 기존 사진과 가입 이름을 보존한다", async () => {
  expect(await saveProfile("  이름  ")).toBeNull()
  expect(rpc).toHaveBeenCalledWith("save_profile", {
    p_name: "이름",
    p_photo: {},
  })
  expect(upload).not.toHaveBeenCalled()
  expect(revalidatePath).toHaveBeenCalledWith("/", "layout")
})
it("사진 삭제를 유지 요청과 구별한다", async () => {
  expect(await saveProfile("이름", null)).toBeNull()
  expect(rpc).toHaveBeenCalledWith("save_profile", {
    p_name: "이름",
    p_photo: { id: null },
  })
})
it("빈 이름과 파일 경로, 위장한 사진은 저장하지 않는다", async () => {
  for (const [name, photo] of [
    [" ", ""],
    ["이름", "https://example.invalid"],
    ["이름", "data:image/webp;base64,AAAA"],
  ])
    expect(await saveProfile(name, photo)).toBeTruthy()
  expect(upload).not.toHaveBeenCalled()
  expect(rpc).not.toHaveBeenCalled()
  expect(photoUrl("../other")).toBeNull()
})
it("정사각형 사진만 서버에서 WebP로 다시 인코딩하고 고유한 경로를 쓴다", async () => {
  const encode = async (width: number) =>
    "data:image/png;base64," +
    (
      await sharp({
        create: { width, height: 320, channels: 3, background: "#000000" },
      })
        .png()
        .toBuffer()
    ).toString("base64")
  expect(await saveProfile("이름", await encode(300))).toBeTruthy()
  expect(await saveProfile("이름", await encode(320))).toBeNull()
  expect(upload).toHaveBeenCalledTimes(1)
  const photoId = rpc.mock.calls[0][1].p_photo.id
  expect(photoUrl(photoId)).toBe("/account/photo/" + photoId)
  expect(upload.mock.calls[0][0]).toBe(id + "/" + photoId + ".webp")
  expect((await sharp(upload.mock.calls[0][1]).metadata()).format).toBe("webp")
})
it("대표와 다른 사람의 탈퇴, 미동의 요청은 거절한다", async () => {
  expect(await changeMember("withdraw", other, true)).toBe("invalid")
  expect(await changeMember("withdraw", id, false)).toBe("invalid")
  requireMember.mockResolvedValue({ id, role: "owner" })
  expect(await changeMember("withdraw", id, true)).toBe("invalid")
  expect(rpc).not.toHaveBeenCalled()
})
it.each(["mfa", "recheck", "stale"])(
  "수락 전 %s 상태를 성공으로 처리하지 않는다",
  async (data) => {
    rpc.mockResolvedValue({ data, error: null })
    expect(await changeMember("accept", other, true)).toBe(data)
    expect(requireOwner).not.toHaveBeenCalled()
    expect(rpc).toHaveBeenCalledWith("member_change", {
      p_id: other,
      p_action: "accept",
    })
  }
)
it("지정과 삭제에는 대표 권한이 필요하다", async () => {
  requireOwner.mockRejectedValue(new Error("denied"))
  for (const action of [
    "promote",
    "demote",
    "requestTransfer",
    "cancel",
    "purge",
    "remove",
  ])
    await expect(changeMember(action, other, true)).rejects.toThrow("denied")
  expect(rpc).not.toHaveBeenCalled()
})
it("탈퇴 후 외부 삭제 요청이 실패해도 로그아웃하고 재시도를 안내한다", async () => {
  expect(await changeMember("withdraw", id, true)).toBe("queued")
  expect(signOut).toHaveBeenCalledWith({ scope: "local" })
})
it("다른 기기만 로그아웃한다", async () => {
  expect(await signOutOthers()).toBe(true)
  expect(signOut).toHaveBeenCalledWith({ scope: "others" })
})
