import { describe, expect, it } from "vitest"

import { previewMembers } from "../../tests/member-fixture"
import {
  availableActions,
  canWithdraw,
  withdrawMember,
  getActorName,
  withdrawnName,
  updateProfile,
  canDisconnectGoogle,
  canManageMembers,
  filterMembers,
  reviewMember,
  type ReviewAction,
} from "./members"

const [admin, approved, google, pending, other, suspended, rejected, former] =
  previewMembers
const at = "2026-12-22T10:30:00Z"

describe("회원 관리", () => {
  it("이용 중인 대표 관리자만 다른 회원을 처리할 수 있다", () => {
    expect(canManageMembers(admin)).toBe(true)
    for (const actor of [
      approved,
      { ...admin, role: "admin" as const },
      pending,
      suspended,
      rejected,
      { ...admin, status: "suspended" as const },
    ]) {
      expect(canManageMembers(actor)).toBe(false)
      expect(reviewMember(actor, pending, "approve", at)).toBe(pending)
    }
    expect(availableActions(admin, admin)).toEqual([])
    expect(reviewMember(admin, admin, "suspend", at)).toBe(admin)
  })
  it("승인 대기를 앞에 두고 이름과 두 이메일로 검색한다", () => {
    expect(filterMembers(previewMembers, "all", "").slice(0, 2)).toEqual([
      pending,
      other,
    ])
    expect(
      filterMembers(
        previewMembers,
        "approved",
        " " + approved.googleEmail?.toUpperCase() + " "
      )
    ).toEqual([approved])
    expect(filterMembers(previewMembers, "pending", pending.name)).toEqual([
      pending,
    ])
    expect(filterMembers(previewMembers, "pending", approved.email)).toEqual([])
    expect(filterMembers(previewMembers, "all", other.email)).toEqual([other])
  })
  it.each([
    [pending, "approve", "approved"],
    [pending, "reject", "rejected"],
    [approved, "suspend", "suspended"],
    [suspended, "reactivate", "approved"],
  ] as const)(
    "허용한 상태 변경만 처리하고 처리자와 일시를 남긴다",
    (before, action, status) => {
      const after = reviewMember(admin, before, action, at)
      expect(after).toEqual({
        ...before,
        status,
        history: [{ byId: admin.id, action, at }, ...before.history],
      })
      expect(reviewMember(admin, after, action, at)).toBe(after)
    }
  )
  it("거절된 회원을 다른 동작으로 전환하지 않는다", () => {
    for (const action of [
      "approve",
      "reject",
      "suspend",
      "reactivate",
    ] as ReviewAction[])
      expect(reviewMember(admin, rejected, action, at)).toBe(rejected)
  })
  it("다른 로그인 수단이 있는 승인 회원만 Google 연결을 해제한다", () => {
    expect(canDisconnectGoogle(approved)).toBe(true)
    for (const member of [
      admin,
      google,
      pending,
      { ...approved, status: "suspended" as const },
    ])
      expect(canDisconnectGoogle(member)).toBe(false)
  })
})
describe("프로필과 회원 탈퇴", () => {
  it("표시 이름과 사진만 바꾸고 가입 이름과 연결 정보를 유지한다", () => {
    const photo = "data:image/png;base64,example"
    const edited = updateProfile(approved, { name: "  행사 기획  ", photo })
    expect(edited).toEqual({ ...approved, name: "행사 기획", photo })
    expect(
      updateProfile(edited, { name: edited.name, photo: null }).photo
    ).toBeNull()
    for (const search of [approved.signupName, "행사 기획"]) {
      expect(filterMembers([edited], "approved", search)).toEqual([edited])
    }
  })
  it("표시 이름이 비었거나 승인된 회원이 아니면 편집하지 않는다", () => {
    expect(updateProfile(approved, { name: "  ", photo: null })).toBe(approved)
    expect(updateProfile(suspended, { name: "미승인", photo: null })).toBe(
      suspended
    )
  })
  it("다른 관리자가 있어도 대표 관리자는 이관 전 탈퇴할 수 없다", () => {
    expect(canWithdraw(admin, previewMembers)).toBe(false)
    expect(canWithdraw(admin, [admin, { ...suspended, role: "admin" }])).toBe(
      false
    )
    expect(withdrawMember(admin, previewMembers, "password", true, at)).toBe(
      admin
    )
    expect(canWithdraw(admin, [{ ...approved, role: "admin" }])).toBe(false)
  })
  it("재확인 수단과 동의가 없거나 잘못된 수단이면 탈퇴할 수 없다", () => {
    expect(withdrawMember(approved, [], null, true, at)).toBe(approved)
    expect(withdrawMember(approved, [], "password", false, at)).toBe(approved)
    expect(withdrawMember(google, [], "password", true, at)).toBe(google)
    const emailOnly = { ...approved, googleEmail: null }
    expect(withdrawMember(emailOnly, [], "google", true, at)).toBe(emailOnly)
    expect(withdrawMember(google, [], "google", true, at).status).toBe(
      "withdrawn"
    )
    for (const account of [pending, rejected, suspended, former]) {
      expect(canWithdraw(account, previewMembers)).toBe(false)
      expect(
        withdrawMember(account, previewMembers, "password", true, at)
      ).toBe(account)
    }
  })
  it("회원 ID와 처리 이력만 보존하고 개인정보와 로그인 수단을 제거한다", () => {
    const viewer = { ...approved, photo: "data:image/png;base64,private" }
    const left = withdrawMember(viewer, [], "password", true, at)
    expect(left).toEqual({
      id: viewer.id,
      status: "withdrawn",
      role: "member",
      name: withdrawnName,
      signupName: "",
      photo: null,
      email: "",
      googleEmail: null,
      hasPassword: false,
      requestedAt: viewer.requestedAt,
      history: [{ action: "withdraw", byId: viewer.id, at }, ...viewer.history],
    })
    expect(availableActions(left, admin)).toEqual([])
    expect(reviewMember(admin, left, "reactivate", at)).toBe(left)
    expect(filterMembers([left], "all", viewer.signupName)).toEqual([])
    expect(filterMembers([left], "withdrawn", viewer.email)).toEqual([])
  })
  it("이름이 같아도 처리자 ID로 구별하고 탈퇴 후 이전 기록에 실명을 남기지 않는다", () => {
    const reviewed = reviewMember(admin, pending, "approve", at)
    const another = { ...approved, name: admin.name, role: "owner" as const }
    const previous = { ...admin, role: "admin" as const }
    const formerAdmin = withdrawMember(
      previous,
      [previous, another],
      "password",
      true,
      at
    )
    const actorId = reviewed.history[0].byId
    expect(getActorName([another, formerAdmin], actorId)).toBe(withdrawnName)
    expect(getActorName([another, formerAdmin], another.id)).toBe(admin.name)
    expect(JSON.stringify(reviewed.history)).not.toContain(admin.name)
    expect(canManageMembers(formerAdmin)).toBe(false)
  })
})
