import { describe, expect, it } from "vitest"

import { previewMembers } from "../../tests/member-fixture"
import { teamRows, type TeamProfile } from "./team"

const [owner, member, google] = previewMembers
const admin = previewMembers.find((m) => m.role === "admin")!
const peers = [member, owner, admin]

describe("팀원 목록", () => {
  it("역할 순서와 같은 역할의 가나다순을 우선하고 본인의 변경한 이름과 사진을 사용한다", () => {
    const viewer = { ...google, name: "하늘", photo: "preview-photo" }
    const rows = teamRows(viewer, peers, " ")
    expect(rows.map((r) => r.name)).toEqual([
      owner.name,
      admin.name,
      member.name,
      "하늘",
    ])
    expect(rows.filter((r) => r.isMe)).toEqual([
      expect.objectContaining({
        name: "하늘",
        photo: "preview-photo",
        role: "member",
      }),
    ])
    expect(
      teamRows({ ...viewer, name: "가을" }, peers, "").map((r) => r.name)
    ).toEqual([owner.name, admin.name, "가을", member.name])
  })

  it("동일한 표시 이름을 각각 표시하고 동명이인에게 나 표시를 붙이지 않는다", () => {
    const viewer: TeamProfile = {
      name: member.name,
      role: "member",
      photo: null,
    }
    const rows = teamRows(viewer, peers, member.name)
    expect(rows).toHaveLength(2)
    expect(rows.filter((r) => r.isMe)).toHaveLength(1)
    expect(new Set(rows.map((r) => r.index)).size).toBe(2)
  })

  it("표시 이름만 공백을 정리해 대소문자 구분 없이 검색한다", () => {
    const viewer = { ...google, name: "Kim" }
    expect(teamRows(viewer, peers, "  kI  ")).toHaveLength(1)
    for (const value of [
      member.signupName,
      member.email,
      google.name,
      "관리자",
    ]) {
      expect(teamRows(viewer, peers, value)).toEqual([])
    }
    expect(teamRows(viewer, [], "")).toEqual([
      expect.objectContaining({ isMe: true }),
    ])
  })
})
