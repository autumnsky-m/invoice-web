import { beforeEach, expect, it, vi } from "vitest"

import { getViewer, requireMember, requireOwner, getTeam } from "./session"

const { getClaims, rpc } = vi.hoisted(() => ({
  getClaims: vi.fn(),
  rpc: vi.fn(),
}))
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseClient: async () => ({ auth: { getClaims }, rpc }),
}))
const { referer } = vi.hoisted(() => ({ referer: vi.fn() }))
vi.mock("next/headers", () => ({
  headers: async () => ({ get: referer }),
}))

const member = {
  status: "approved",
  id: "bfc0d047-3284-49ae-86f0-b716f45fdb39",
  name: "회원",
  signupName: "가입자",
  role: "member",
  company: { kind: "company", name: "회사" },
}
beforeEach(() => {
  vi.clearAllMocks()
  getClaims.mockResolvedValue({
    data: {
      claims: {
        sub: "id",
        email: "demo@example.invalid",
        aal: "aal1",
        user_metadata: {
          role: "owner",
          status: "approved",
          full_name: "신청자",
        },
      },
    },
  })
  rpc.mockResolvedValue({ data: member })
})

it("세션이 없으면 회원 자료를 요청하지 않는다", async () => {
  getClaims.mockResolvedValue({ data: null })
  expect(await getViewer()).toEqual({ status: "signed-out" })
  expect(rpc).not.toHaveBeenCalled()
})
it("저장 중 로그인이 끊기면 보던 문서로 돌아올 주소로 보낸다", async () => {
  getClaims.mockResolvedValue({ data: null })
  const id = "282bed38-bd65-4ff3-957e-c80bf58beeda"
  referer.mockReturnValue(`https://company.example/quotes/${id}`)
  await expect(requireMember()).rejects.toMatchObject({
    digest: expect.stringContaining(
      `/login?error=expired&next=%2Fquotes%2F${id}`
    ),
  })
  expect(referer).toHaveBeenCalledWith("referer")
})
it("신청 전에는 Google 이름만 입력에 활용하고 메타데이터 권한을 무시한다", async () => {
  rpc.mockResolvedValue({ data: null, error: null })
  expect(await getViewer()).toEqual({
    status: "applicant",
    email: "demo@example.invalid",
    name: "신청자",
  })
  await expect(requireMember()).rejects.toThrow("NEXT_REDIRECT")
})
it.each(["rejected", "pending", "suspended", "withdrawn"])(
  "같은 세션도 %s 변경 직후 차단한다",
  async (status) => {
    expect(await requireMember()).toMatchObject(member)
    rpc.mockResolvedValue({ data: { status } })
    await expect(requireMember()).rejects.toThrow("NEXT_REDIRECT")
    await expect(getTeam()).rejects.toThrow("NEXT_REDIRECT")
    expect(rpc).not.toHaveBeenCalledWith("team_members")
  }
)
it("서버 권한 오류·잘못된 응답은 미신청으로 취급하지 않는다", async () => {
  rpc.mockResolvedValueOnce({ error: { code: "42501" }, data: null })
  expect((await getViewer()).status).toBe("signed-out")
  rpc.mockResolvedValueOnce({ error: { code: "network" }, data: null })
  expect((await getViewer()).status).toBe("unavailable")
  rpc.mockResolvedValueOnce({ data: { status: "approved" } })
  expect((await getViewer()).status).toBe("unavailable")
})
it("일반 회원과 2단계 인증 전 대표는 관리자 페이지를 열지 못한다", async () => {
  await expect(requireOwner()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK")
  rpc.mockResolvedValue({ data: { ...member, role: "admin" } })
  await expect(requireOwner()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK")
  rpc.mockResolvedValue({ data: { ...member, role: "owner" } })
  await expect(requireOwner()).rejects.toThrow("NEXT_REDIRECT")
})
it("팀 목록에는 본인 외의 이름과 역할만 제공한다", async () => {
  rpc.mockResolvedValueOnce({ data: member }).mockResolvedValueOnce({
    data: [
      { ...member, is_self: true },
      {
        ...member,
        name: "동료",
        is_self: false,
        email: "hidden@example.invalid",
      },
    ],
  })
  expect(await getTeam()).toEqual([
    { name: "동료", role: "member", photo: null },
  ])
})

it("삭제 예정인 공간의 회원은 업무 화면을 열지 못한다", async () => {
  rpc.mockResolvedValue({
    data: {
      status: "closed",
      role: "owner",
      company: { kind: "company", name: "회사" },
      purgeAt: "2027-02-01T00:00:00+00:00",
    },
  })
  expect((await getViewer()).status).toBe("closed")
  await expect(requireMember()).rejects.toMatchObject({
    digest: expect.stringContaining("/account/status"),
  })
})
it("개인 공간은 대표여도 관리자 페이지가 없다", async () => {
  rpc.mockResolvedValue({
    data: {
      ...member,
      role: "owner",
      company: { kind: "personal", name: "회원" },
    },
  })
  await expect(requireOwner()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK")
})
