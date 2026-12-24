import { beforeEach, expect, it, vi } from "vitest"

import { mapDirectory } from "./admin-directory"
import { reviewMembership } from "./review"

const { rpc, requireOwner, revalidatePath } = vi.hoisted(() => ({
  rpc: vi.fn(),
  requireOwner: vi.fn(),
  revalidatePath: vi.fn(),
}))
vi.mock("./session", () => ({ requireOwner }))
vi.mock("next/cache", () => ({ revalidatePath }))
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseClient: async () => ({ rpc }),
}))

const owner = "77699be4-7481-4b59-b88a-79a641d782e0"
const target = "098ab7cd-98e9-4194-83b8-d75f2a55676d"
beforeEach(() => {
  vi.resetAllMocks()
  requireOwner.mockResolvedValue({ id: owner })
  rpc.mockResolvedValue({ error: null })
})

it.each(["approve", "reject", "suspend", "reactivate"])(
  "%s 처리는 대표 권한 확인 후 회원 처리 함수로 전달한다",
  async (action) => {
    expect(await reviewMembership(target, action)).toBe("ok")
    expect(requireOwner).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith("review_membership", {
      p_member_id: target,
      p_action: action,
    })
    expect(revalidatePath).toHaveBeenCalledWith("/admin", "layout")
  }
)
it("승인되지 않은 관리자 요청은 처리를 시도하지 않는다", async () => {
  requireOwner.mockRejectedValue(new Error("denied"))
  await expect(reviewMembership(target, "approve")).rejects.toThrow("denied")
  expect(rpc).not.toHaveBeenCalled()
})
it("자신의 계정·잘못된 식별자·비활성 기능을 서버에서 차단한다", async () => {
  expect(await reviewMembership(owner, "suspend")).toBe("invalid")
  expect(await reviewMembership("invalid", "approve")).toBe("invalid")
  for (const action of [
    "remove",
    "purge",
    "promote",
    "demote",
    "requestTransfer",
  ])
    expect(await reviewMembership(target, action)).toBe("invalid")
  expect(rpc).not.toHaveBeenCalled()
})
it("동시 처리·접근 거절과 통신 장애를 성공으로 표시하지 않는다", async () => {
  rpc
    .mockResolvedValueOnce({ error: { code: "22023" } })
    .mockResolvedValueOnce({ error: { code: "42501" } })
    .mockResolvedValueOnce({ error: { code: "network" } })
  expect(await reviewMembership(target, "approve")).toBe("stale")
  expect(await reviewMembership(target, "approve")).toBe("stale")
  expect(await reviewMembership(target, "approve")).toBe("failed")
})
it("회원 상태 변경과 대표 초기 지정을 구분하고 익명 이력도 보존한다", () => {
  const profile = {
    id: owner,
    role: "owner",
    status: "approved",
    name: "대표",
    signup_name: "대표",
    email: "owner@example.invalid",
    provider: "google",
    photo_id: "",
    purge_at: "",
    requested_at: "2026-12-24T01:00:00Z",
    reviewed_at: "",
  }
  const entry = {
    action: "approve",
    from_role: "member",
    to_role: "member",
    member_id: target,
    actor_id: owner,
    automatic: false,
    created_at: profile.requested_at,
  }
  const directory = mapDirectory(
    [profile, { ...profile, id: target, role: "member" }],
    [
      entry,
      { ...entry, member_id: owner, actor_id: null, to_role: "owner" },
      { ...entry, member_id: null },
    ],
    owner
  )
  expect(directory.viewer.history[0].action).toBe("setup")
  expect(directory.members[1].history[0].fromRole).toBeUndefined()
  expect(directory.removedHistory).toHaveLength(1)
  expect(() => mapDirectory([], [], owner)).toThrow()
})
