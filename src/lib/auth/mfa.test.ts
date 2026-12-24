import { beforeEach, expect, it, vi } from "vitest"
import { loadOwnerFactors } from "./mfa"
import { enrollAuthenticator, verifyAuthenticator } from "./mfa-actions"

const { requireMember, ownerVerified, mfa } = vi.hoisted(() => ({
  requireMember: vi.fn(),
  ownerVerified: vi.fn(),
  mfa: {
    enroll: vi.fn(),
    unenroll: vi.fn(),
    listFactors: vi.fn(),
    challenge: vi.fn(),
    verify: vi.fn(),
  },
}))

vi.mock("./session", () => ({ requireMember, ownerVerified }))
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseClient: async () => ({ auth: { mfa } }),
}))

const primary = {
  id: "67b52918-07ff-41fd-91d0-df14f6a4f50c",
  friendly_name: "기본 인증 앱",
  factor_type: "totp",
  status: "verified",
}
const backup = {
  ...primary,
  id: "e0b62def-6a1c-40c0-91d6-e952933a66f3",
  friendly_name: "예비 인증 앱",
}
function factors(...all: (typeof primary)[]) {
  mfa.listFactors.mockResolvedValue({
    data: {
      all,
      totp: all.filter(
        (f) => f.status === "verified" && f.factor_type === "totp"
      ),
    },
  })
}
beforeEach(() => {
  vi.resetAllMocks()
  requireMember.mockResolvedValue({ role: "owner" })
  factors()
  ownerVerified.mockResolvedValue(false)
  mfa.enroll.mockResolvedValue({
    data: {
      id: primary.id,
      totp: {
        qr_code: "data:image/svg+xml;utf-8,<svg/>",
        secret: "omit",
        uri: "omit",
      },
    },
  })
  mfa.unenroll.mockResolvedValue({ error: null })
  mfa.challenge.mockResolvedValue({ data: { id: "challenge" } })
  mfa.verify.mockResolvedValue({ error: null })
})
it("승인 회원이 아니면 인증 수단을 조회·생성·검증하지 않는다", async () => {
  requireMember.mockRejectedValue(new Error("denied"))
  await expect(enrollAuthenticator()).rejects.toThrow("denied")
  await expect(verifyAuthenticator(primary.id, "123456")).rejects.toThrow(
    "denied"
  )
  expect(mfa.listFactors).not.toHaveBeenCalled()
  expect(mfa.enroll).not.toHaveBeenCalled()
})
it("조회 장애 시 첫 등록으로 간주하지 않는다", async () => {
  mfa.listFactors.mockResolvedValue({ error: { status: 503 } })
  expect(await loadOwnerFactors()).toBeNull()
  expect(await enrollAuthenticator()).toHaveProperty("error")
  expect(mfa.enroll).not.toHaveBeenCalled()
})
it("기존 Google OTP 등록을 유지하고 기본 기기와 예비 기기를 구분한다", async () => {
  factors(primary, backup)
  expect((await loadOwnerFactors())?.authenticators).toEqual([
    { id: primary.id, label: "기본 기기" },
    { id: backup.id, label: "예비 기기" },
  ])
  expect(mfa.enroll).not.toHaveBeenCalled()
  expect(mfa.unenroll).not.toHaveBeenCalled()
})
it("첫 등록은 QR과 식별자만 반환한다", async () => {
  expect(await enrollAuthenticator()).toEqual({
    id: primary.id,
    qr: "data:image/svg+xml;base64,PHN2Zy8+",
  })
  expect(mfa.enroll).toHaveBeenCalledWith(
    expect.objectContaining({ factorType: "totp" })
  )
})
it("첫 등록을 중단하고 다시 시도할 때 같은 이름의 미확인 항목만 정리한다", async () => {
  factors(
    { ...primary, status: "unverified" },
    { ...backup, status: "unverified" }
  )
  await enrollAuthenticator()
  expect(mfa.unenroll).toHaveBeenCalledExactlyOnceWith({ factorId: primary.id })
})
it("기존 앱이 있으면 2단계 인증 전에는 추가 등록과 미확인 앱 인증을 거절한다", async () => {
  factors(primary, { ...backup, status: "unverified" })
  expect(await enrollAuthenticator()).toHaveProperty("error")
  await verifyAuthenticator(backup.id, "123456")
  expect(mfa.challenge).not.toHaveBeenCalled()
  expect(mfa.unenroll).not.toHaveBeenCalled()
  expect(mfa.enroll).not.toHaveBeenCalled()
})
it("인증 후에만 예비 앱을 등록하며 기존에 확인한 앱은 제거하지 않는다", async () => {
  ownerVerified.mockResolvedValue(true)
  factors(primary)
  await enrollAuthenticator()
  expect(mfa.enroll).toHaveBeenCalledWith(
    expect.objectContaining({ friendlyName: "예비 인증 앱" })
  )
  factors(primary, backup)
  expect(await enrollAuthenticator()).toHaveProperty("error")
  expect(mfa.enroll).toHaveBeenCalledTimes(1)
  expect(mfa.unenroll).not.toHaveBeenCalled()
})
it("다른 수단과 형식이 잘못된 코드는 확인 요청 전에 거절한다", async () => {
  factors(primary)
  await verifyAuthenticator(backup.id, "123456")
  await verifyAuthenticator(primary.id, "1e2345")
  await verifyAuthenticator(primary.id, "12345")
  expect(mfa.challenge).not.toHaveBeenCalled()
})
it("등록할 때와 예비 앱 인증 모두 본인의 인증 요청을 사용한다", async () => {
  factors({ ...primary, status: "unverified" })
  await expect(verifyAuthenticator(primary.id, "012345")).rejects.toThrow(
    "NEXT_REDIRECT"
  )
  factors(primary, backup)
  await expect(verifyAuthenticator(backup.id, "012345")).rejects.toThrow(
    "NEXT_REDIRECT"
  )
  expect(mfa.verify).toHaveBeenLastCalledWith({
    factorId: backup.id,
    challengeId: "challenge",
    code: "012345",
  })
})
it("잘못된 번호와 요청 제한은 관리자 센터로 보내지 않는다", async () => {
  factors(primary)
  mfa.verify.mockResolvedValueOnce({ error: { status: 422 } })
  expect(await verifyAuthenticator(primary.id, "123456")).toContain("새 번호")
  mfa.challenge.mockResolvedValueOnce({ error: { status: 429 } })
  expect(await verifyAuthenticator(primary.id, "123456")).toContain("잠시")
  expect(mfa.verify).toHaveBeenCalledTimes(1)
})
