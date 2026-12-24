import { describe, expect, it } from "vitest"

import { memberEvents } from "./member-events"
import { previewMembers } from "../../tests/member-fixture"
import { applyRoleCommand } from "./ownership"

describe("전체 회원 처리 이력", () => {
  it("이관 양쪽의 기록을 단계별로 한 번만 표시합니다", () => {
    const state = { members: previewMembers, transfer: null }
    const requested = applyRoleCommand(
      state,
      "admin",
      { action: "requestTransfer", memberId: "manager" },
      "password",
      "2026-12-23T08:00:00Z"
    ).state
    const accepted = applyRoleCommand(
      requested,
      "manager",
      { action: "accept", transferId: requested.transfer!.id },
      "google",
      "2026-12-23T08:10:00Z"
    ).state
    const rows = memberEvents(accepted.members).filter((e) => e.transferId)
    expect(rows.map((row) => row.action)).toEqual([
      "accepted",
      "requestTransfer",
    ])
    expect(rows[0].targets).toEqual(["김지원", "정유진"])
    expect(rows[0].actor).toBe("정유진")
  })
  it("같은 날 처리한 서로 다른 회원의 이력을 남기고 탈퇴한 처리자를 익명으로 표시합니다", () => {
    const [owner, first, second] = previewMembers
    const history = [
      { action: "approve" as const, at: "2026-12-23", byId: owner.id },
    ]
    const entries = memberEvents([
      { ...owner, status: "withdrawn" },
      { ...first, history },
      { ...second, history },
    ])
    expect(entries).toHaveLength(2)
    expect(entries.every((e) => e.actor === "탈퇴한 회원")).toBe(true)
    expect(entries.map((e) => e.targets[0])).toEqual([first.name, second.name])
  })
})
