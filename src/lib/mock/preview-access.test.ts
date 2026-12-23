import { afterEach, describe, expect, it, vi } from "vitest"

import { canManageMembers, canWithdraw } from "../members"
import {
  answerPreviewTransfer,
  getPreviewState,
  getPreviewTeammates,
  personalPreview,
  requirePreviewOwner,
} from "./preview-access"

const jar = vi.hoisted(() => new Map<string, string>())
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (key: string) => ({ value: jar.get(key) }),
    set: (key: string, value: string) => jar.set(key, value),
  }),
}))
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(path)
  },
  notFound: () => {
    throw new Error("404")
  },
}))

function preview(role: string) {
  vi.stubEnv("NODE_ENV", "development")
  vi.stubEnv("ACCOUNT_PREVIEW_MEMBER", role)
}
afterEach(() => {
  jar.clear()
  vi.unstubAllEnvs()
})

describe("팀원 목록 미리보기", () => {
  it.each(["admin", "manager", "member", "google", "former-owner"])(
    "%s에게 본인을 제외한 이용 중인 팀원의 사진·표시 이름·역할만 전달한다",
    async (role) => {
      preview(role)
      const { viewer, directory } = await getPreviewState()
      const teammates = await getPreviewTeammates()
      expect(teammates).toHaveLength(3)
      expect(teammates).toEqual(
        directory.members
          .filter((m) => m.status === "approved" && m.id !== viewer.id)
          .map(({ name, role, photo }) => ({ name, role, photo }))
      )
      for (const peer of teammates)
        expect(Object.keys(peer).sort()).toEqual(["name", "photo", "role"])
      const personal = personalPreview(viewer, directory)
      expect(personal.initial.members.map((m) => m.id)).toEqual([viewer.id])
    }
  )
  it.each([
    ["waiting", "/account/status?example=pending"],
    ["denied", "/account/status?example=rejected"],
    ["stopped", "/account/status?example=suspended"],
    ["former", "/login"],
    ["unknown", "/login"],
  ])(
    "%s 계정은 예시 대체 계정으로도 목록을 받을 수 없다",
    async (role, destination) => {
      preview(role)
      await expect(getPreviewTeammates()).rejects.toThrow(destination)
    }
  )
})

describe("관리자 센터 미리보기", () => {
  it.each(["member", "google", "former-owner", "manager", "unknown"])(
    "%s는 직접 접속해도 회원 목록에 접근하지 못합니다",
    async (role) => {
      preview(role)
      await expect(requirePreviewOwner()).rejects.toThrow("/quotes")
      const { viewer, directory } = await getPreviewState()
      const data = personalPreview(viewer, directory)
      expect(data.initial.members).toEqual([{ ...viewer, history: [] }])
      expect(data.initial.transfer?.fromId).toBe(
        role === "manager" ? "" : undefined
      )
      expect(JSON.stringify(data)).not.toContain("haeun@example.com")
      expect(canWithdraw(viewer, data.initial.members, data.otherOwner)).toBe(
        true
      )
    }
  )
  it("업무 화면에는 대표 관리자도 본인의 정보만 받습니다", async () => {
    preview("admin")
    const { viewer, directory } = await requirePreviewOwner()
    expect(canManageMembers(viewer)).toBe(true)
    const { initial } = personalPreview(viewer, directory)
    expect(initial.members).toHaveLength(1)
    expect(initial.transfer).toBeNull()
  })
  it("수신자 본인 확인 후 수락한 브라우저만 접근하고 같은 요청을 다시 처리하지 않습니다", async () => {
    preview("manager")
    const { directory } = await getPreviewState()
    const id = directory.transfer!.id
    expect(await answerPreviewTransfer(id, "accept", null)).toBe(false)
    expect(await answerPreviewTransfer("unknown", "accept", "google")).toBe(
      false
    )
    expect(await answerPreviewTransfer(id, "accept", "google")).toMatchObject({
      role: "owner",
      transfer: { fromId: "", status: "accepted" },
    })
    const { viewer, directory: next } = await requirePreviewOwner()
    expect(viewer.role).toBe("owner")
    expect(next.members.filter((m) => canManageMembers(m))).toEqual([viewer])
    expect(await answerPreviewTransfer(id, "reject", null)).toBe(false)
    jar.clear()
    await expect(requirePreviewOwner()).rejects.toThrow("/quotes")
  })
  it("거절하면 권한을 얻지 못합니다", async () => {
    preview("manager")
    const { directory } = await getPreviewState()
    expect(
      await answerPreviewTransfer(directory.transfer!.id, "reject", null)
    ).toMatchObject({
      role: "admin",
      transfer: { fromId: "", status: "rejected" },
    })
    await expect(requirePreviewOwner()).rejects.toThrow("/quotes")
  })
  it("운영 빌드에서는 로컬 설정이나 이관 결과로 관리 기능을 열 수 없습니다", async () => {
    preview("manager")
    const { directory } = await getPreviewState()
    const id = directory.transfer!.id
    await answerPreviewTransfer(id, "accept", "password")
    vi.stubEnv("NODE_ENV", "production")
    await expect(requirePreviewOwner()).rejects.toThrow("404")
    expect(await answerPreviewTransfer(id, "reject", null)).toBe(false)
    vi.stubEnv("ACCOUNT_PREVIEW_MEMBER", "admin")
    await expect(requirePreviewOwner()).rejects.toThrow("404")
    expect((await getPreviewState()).viewer.role).toBe("member")
  })
})
