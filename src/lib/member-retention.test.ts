import { describe, expect, it } from "vitest"

import { memberEvents } from "./member-events"
import {
  expireMembers,
  nextRemovalTick,
  removalSchedule,
  reviewDirectory,
} from "./member-retention"
import {
  availableActions,
  filterMembers,
  withdrawMember,
  withdrawnName,
  type Member,
} from "./members"
import { previewMembers } from "../../tests/member-fixture"
import { applyRoleCommand } from "./ownership"

const [owner, active, , pending, , stopped, denied, former, manager] =
  previewMembers
const now = Date.parse("2026-12-23T12:34:56.789+09:00")
const day = 86_400_000
const deadline = now + 30 * day
const initial = { members: previewMembers, transfer: null }

describe("회원 삭제", () => {
  it("이용 중지 자체에는 만료 기한이 없고 대표 관리자에게만 재활성화와 삭제를 허용한다", () => {
    expect(availableActions(stopped, owner)).toEqual(["reactivate", "remove"])
    expect(availableActions(denied, owner)).toEqual(["purge"])
    expect(expireMembers(initial, deadline + 365 * day).members).toContainEqual(
      stopped
    )
    for (const actor of [manager, active, stopped, pending, former]) {
      expect(
        reviewDirectory(initial, actor.id, stopped.id, "remove", now).changed
      ).toBe(false)
      expect(
        reviewDirectory(initial, actor.id, denied.id, "purge", now).changed
      ).toBe(false)
    }
    for (const target of [owner, manager, active, pending, former]) {
      for (const action of ["remove", "purge"] as const)
        expect(
          reviewDirectory(initial, owner.id, target.id, action, now).changed
        ).toBe(false)
    }
    expect(
      reviewDirectory(initial, owner.id, denied.id, "remove", now).changed
    ).toBe(false)
    expect(
      reviewDirectory(initial, owner.id, stopped.id, "purge", now).changed
    ).toBe(false)
    const reactivated = reviewDirectory(
      initial,
      owner.id,
      stopped.id,
      "reactivate",
      now
    )
    expect(reactivated.changed).toBe(true)
    expect(
      reviewDirectory(reactivated.state, owner.id, stopped.id, "remove", now)
        .changed
    ).toBe(false)
  })

  it("삭제 즉시 탈퇴 처리하고 이름·사진·두 이메일과 로그인 연결을 지우며 되살릴 수 없다", () => {
    const target = {
      ...stopped,
      signupName: "신청 이름",
      googleEmail: "linked@example.com",
      photo: "photo-data",
    }
    const { state, changed } = reviewDirectory(
      { members: [owner, target], transfer: null },
      owner.id,
      target.id,
      "remove",
      now
    )
    expect(changed).toBe(true)
    const erased = state.members[1]
    expect(erased).toMatchObject({
      status: "withdrawn",
      name: withdrawnName,
      signupName: "",
      hasPassword: false,
      email: "",
      googleEmail: null,
      photo: null,
    })
    expect(erased.history[0]).toEqual({
      action: "remove",
      byId: owner.id,
      at: new Date(now).toISOString(),
    })
    for (const term of [
      target.name,
      target.signupName,
      target.email,
      target.googleEmail,
      target.photo,
    ]) {
      expect(JSON.stringify(state)).not.toContain(term)
      expect(filterMembers(state.members, "all", term)).toEqual([])
    }
    for (const action of ["reactivate", "remove", "purge"] as const)
      expect(
        reviewDirectory(state, owner.id, target.id, action, now).changed
      ).toBe(false)
    expect(removalSchedule(erased, now)).toMatchObject({ deadline, days: 30 })
    expect(expireMembers(state, deadline - 1)).toBe(state)
    expect(expireMembers(state, deadline).members).toEqual([owner])
  })

  it("거절 신청을 직접 영구 삭제하면 즉시 목록과 검색에서 사라지고 익명 이력만 한 번 남는다", () => {
    const { state, changed } = reviewDirectory(
      initial,
      owner.id,
      denied.id,
      "purge",
      now
    )
    expect(changed).toBe(true)
    expect(state.members).toHaveLength(previewMembers.length - 1)
    expect(filterMembers(state.members, "all", denied.email)).toEqual([])
    for (const value of [denied.name, denied.email, denied.id])
      expect(JSON.stringify(state)).not.toContain(value)
    expect(state.removedHistory?.map((e) => e.action)).toEqual([
      "purge",
      "reject",
    ])
    expect(reviewDirectory(state, owner.id, denied.id, "purge", now)).toEqual({
      state,
      changed: false,
    })
    const next = applyRoleCommand(
      state,
      owner.id,
      { action: "requestTransfer", memberId: manager.id },
      "password",
      new Date(now).toISOString()
    ).state
    expect(next.removedHistory).toEqual(state.removedHistory)
    expect(
      memberEvents(next.members, next.removedHistory).find(
        (e) => e.action === "purge"
      )
    ).toMatchObject({ actor: owner.name, targets: ["삭제된 회원"] })
  })
})

describe("30일 영구 삭제", () => {
  it("본인 탈퇴와 거절 처리 시각부터 정확히 720시간, 일괄 만료와 중복 실행도 처리한다", () => {
    const left = withdrawMember(
      active,
      initial.members,
      "password",
      true,
      new Date(now).toISOString()
    )
    const first = { members: [owner, left, pending], transfer: null }
    const { state } = reviewDirectory(
      first,
      owner.id,
      pending.id,
      "reject",
      now
    )
    const rejected = state.members[2]
    expect(removalSchedule(rejected, now + 23 * day)).toEqual({
      start: now,
      deadline,
      days: 7,
    })
    expect(nextRemovalTick(state.members, now)).toBe(day)
    expect(nextRemovalTick(state.members, deadline - 1)).toBe(1)
    expect(expireMembers(state, deadline - 1)).toBe(state)
    const expired = expireMembers(state, deadline)
    expect(expired.members).toEqual([owner])
    expect(
      expired.removedHistory?.filter((e) => e.action === "autoPurge")
    ).toEqual(
      Array(2).fill({
        action: "autoPurge",
        at: new Date(deadline).toISOString(),
        byId: null,
      })
    )
    expect(expireMembers(expired, deadline + day)).toBe(expired)
    expect(
      reviewDirectory(state, owner.id, rejected.id, "purge", deadline)
    ).toEqual({ state: expired, changed: false })
    const events = memberEvents(expired.members, expired.removedHistory)
    expect(events.find((e) => e.action === "withdraw")?.actor).toBe(
      withdrawnName
    )
    expect(events.find((e) => e.action === "autoPurge")?.actor).toBe(
      "자동 처리"
    )
  })
  it("기존 날짜는 한국 자정 기준이며 잘못된 기록이나 이관 거절로부터 기한을 추정하지 않는다", () => {
    expect(removalSchedule(denied, now)?.deadline).toBe(
      Date.parse("2027-01-09T00:00:00+09:00")
    )
    expect(removalSchedule(former, now)?.deadline).toBe(
      Date.parse("2027-01-14T00:00:00+09:00")
    )
    const invalid: Member = {
      ...denied,
      history: [
        { action: "rejected", at: "2026-12-01", byId: owner.id },
        { action: "reject", at: "invalid", byId: owner.id },
      ],
    }
    expect(removalSchedule(invalid, now)).toBeNull()
    expect(removalSchedule({ ...invalid, history: [] }, now)).toBeNull()
  })
  it("이전 처리자가 탈퇴한 뒤 다른 회원과 과거 익명 이력에서도 해당 식별자를 지운다", () => {
    const previous = { ...owner, role: "admin" as const }
    const newOwner = { ...manager, role: "owner" as const }
    const left = withdrawMember(
      previous,
      [newOwner, previous],
      "password",
      true,
      new Date(now).toISOString()
    )
    const state = {
      members: [newOwner, active, left],
      removedHistory: denied.history,
      transfer: null,
    }
    const result = expireMembers(state, deadline + day)
    const events = memberEvents(result.members, result.removedHistory)
    expect(events.find((e) => e.action === "reject")?.actor).toBe(withdrawnName)
    expect(events.find((e) => e.action === "promote")?.actor).toBe(
      withdrawnName
    )
    expect(events.some((e) => e.byId === previous.id)).toBe(false)
    expect(result.members.some((m) => m.id === previous.id)).toBe(false)
  })
})
