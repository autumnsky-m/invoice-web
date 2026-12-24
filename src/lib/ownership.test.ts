import { describe, expect, it } from "vitest"

import {
  availableActions,
  canWithdraw,
  filterMembers,
  getActorName,
  reviewMember,
  withdrawMember,
  type WithdrawalMethod,
} from "./members"
import { previewMembers } from "../../tests/member-fixture"
import {
  applyRoleCommand,
  reconcileTransfer,
  type MemberDirectoryState,
  type RoleCommand,
} from "./ownership"

const at = "2026-12-22T14:25:03.123Z"
const expiry = "2026-12-29T14:25:03.123Z"
const initial = { members: previewMembers, transfer: null }
const [owner, member, other, pending, , suspended, rejected, former, manager] =
  previewMembers
const promote = { action: "promote", memberId: member.id } as const
const request = { action: "requestTransfer", memberId: manager.id } as const
const demote = { action: "demote", memberId: manager.id } as const

function run(
  state: MemberDirectoryState,
  actor: string,
  command: RoleCommand,
  method: WithdrawalMethod | null = "password",
  time = at
) {
  return applyRoleCommand(state, actor, command, method, time)
}

function setup() {
  const { state } = run(initial, owner.id, request)
  const transferId = state.transfer!.id
  return {
    state,
    accept: { action: "accept", transferId },
    reject: { action: "reject", transferId },
    cancel: { action: "cancel", transferId },
  } as const
}

describe("회원 관리 권한", () => {
  it("관리자의 가입 이메일 검색 결과는 한 명으로 좁혀진다", () => {
    expect(filterMembers(previewMembers, "all", manager.email)).toEqual([
      manager,
    ])
  })
  it("대표 관리자만 권한과 회원 상태를 변경한다", () => {
    expect(availableActions(member, owner)).toEqual(["promote", "suspend"])
    expect(availableActions(manager, owner)).toEqual([
      "requestTransfer",
      "demote",
    ])
    expect(availableActions(manager, owner, true)).toEqual(["demote"])
    expect(availableActions(member, manager)).toEqual([])
    expect(availableActions(pending, manager)).toEqual([])
    expect(availableActions(pending, owner)).toEqual(["approve", "reject"])
    expect(reviewMember(owner, pending, "approve", at).status).toBe("approved")
    expect(reviewMember(manager, pending, "approve", at)).toBe(pending)
    expect(reviewMember(manager, pending, "reject", at)).toBe(pending)
    expect(reviewMember(manager, member, "suspend", at)).toBe(member)
    expect(reviewMember(manager, suspended, "reactivate", at)).toBe(suspended)
    for (const actor of [owner, manager]) {
      for (const target of [owner, manager])
        expect(reviewMember(actor, target, "suspend", at)).toBe(target)
    }
    for (const actor of [
      manager,
      member,
      pending,
      former,
      { ...owner, id: "missing" },
    ]) {
      for (const command of [promote, request, demote])
        expect(run(initial, actor.id, command).state).toBe(initial)
    }
  })

  it("승인된 일반 회원만 재확인 후 지정할 수 있다", () => {
    for (const target of [owner, manager, pending, suspended, rejected, former])
      expect(
        run(initial, owner.id, { ...promote, memberId: target.id }).changed
      ).toBe(false)
    for (const method of [null, "google"] as const)
      for (const command of [promote, request, demote])
        expect(run(initial, owner.id, command, method).changed).toBe(false)
    expect(
      run(initial, owner.id, { ...demote, memberId: owner.id }).changed
    ).toBe(false)
    expect(
      run(initial, owner.id, { ...request, memberId: other.id }).changed
    ).toBe(false)
  })

  it("권한 변경은 역할과 이력만 갱신하고 승인 상태와 이름을 보존한다", () => {
    const promoted = run(initial, owner.id, promote).state
    const target = promoted.members.find((m) => m.id === member.id)!
    expect(target).toEqual({
      ...member,
      role: "admin",
      history: [
        {
          action: "promote",
          fromRole: "member",
          toRole: "admin",
          byId: owner.id,
          at,
        },
        ...member.history,
      ],
    })
    expect(
      filterMembers(promoted.members, "approved", member.signupName, "admin")
    ).toEqual([target])
    expect(filterMembers(promoted.members, "all", "", "owner")).toEqual([owner])
    expect(filterMembers(promoted.members, "all", "", "member")).not.toContain(
      former
    )
    const reverted = run(promoted, owner.id, {
      ...demote,
      memberId: target.id,
    }).state
    expect(reverted.members.find((m) => m.id === target.id)).toMatchObject({
      ...member,
      history: expect.any(Array),
    })
    expect(
      run(reverted, owner.id, { ...demote, memberId: target.id }).changed
    ).toBe(false)
  })
})

describe("대표 관리자 이관", () => {
  it("요청만으로는 권한을 변경할 수 없고 중복 요청도 받지 않는다", () => {
    const { state, accept, reject, cancel } = setup()
    expect(state.transfer).toMatchObject({
      status: "pending",
      fromId: owner.id,
      toId: manager.id,
      requestedAt: at,
      expiresAt: expiry,
    })
    expect(state.members.map((m) => m.role)).toEqual(
      initial.members.map((m) => m.role)
    )
    expect(run(state, owner.id, request).state).toBe(state)
    const promoted = run(state, owner.id, promote).state
    expect(
      run(promoted, owner.id, { ...request, memberId: member.id }).changed
    ).toBe(false)
    for (const command of [accept, reject]) {
      expect(run(state, owner.id, command).changed).toBe(false)
      expect(run(promoted, member.id, command).changed).toBe(false)
    }
    expect(run(state, manager.id, cancel).changed).toBe(false)
    expect(run(state, manager.id, accept, null).changed).toBe(false)
    expect(canWithdraw(state.members[0], state.members)).toBe(false)
  })

  it("수신자가 수락하면 두 회원 이력과 역할을 동시에 바꾸고 기존 대표의 탈퇴만 허용한다", () => {
    const { state, accept } = setup()
    const result = run(
      state,
      manager.id,
      accept,
      "google",
      "2026-12-29T14:25:03.122Z"
    )
    expect(result.changed).toBe(true)
    const { members, transfer } = result.state
    expect(transfer?.status).toBe("accepted")
    expect(members.filter((m) => m.role === "owner").map((m) => m.id)).toEqual([
      manager.id,
    ])
    const newOwner = members.find((m) => m.id === manager.id)!
    const previous = members[0]
    expect(previous.role).toBe("admin")
    expect(reviewMember(previous, pending, "approve", at)).toBe(pending)
    expect(reviewMember(newOwner, pending, "approve", at).status).toBe(
      "approved"
    )
    for (const m of [previous, newOwner]) {
      expect(m.history[0]).toMatchObject({
        action: "accepted",
        byId: manager.id,
        toRole: m.role,
        transferId: accept.transferId,
      })
      expect(canWithdraw(m, members)).toBe(m.id === owner.id)
    }
    expect(run(result.state, owner.id, promote).changed).toBe(false)
    expect(run(result.state, manager.id, promote).changed).toBe(true)
    expect(run(result.state, manager.id, accept).changed).toBe(false)
    expect(withdrawMember(previous, members, "password", true, at).status).toBe(
      "withdrawn"
    )
  })

  it("취소·거절 및 재요청 뒤에는 이전 요청에 응답할 수 없다", () => {
    const { state, accept, reject, cancel } = setup()
    for (const [actor, command, status] of [
      [owner, cancel, "cancelled"],
      [manager, reject, "rejected"],
    ] as const) {
      const ended = run(state, actor.id, command, null).state
      expect(ended.transfer?.status).toBe(status)
      expect(ended.members.map((m) => m.role)).toEqual(
        initial.members.map((m) => m.role)
      )
      const next = run(ended, owner.id, request).state
      expect(next.transfer?.id).not.toBe(accept.transferId)
      expect(run(next, manager.id, accept).state).toBe(next)
      expect(run(next, owner.id, cancel).state).toBe(next)
    }
  })

  it("정확히 7일이 되면 만료 처리가 수락보다 우선한다", () => {
    const { state, accept } = setup()
    const result = run(state, manager.id, accept, "password", expiry)
    expect(result.changed).toBe(false)
    expect(result.state.transfer).toMatchObject({
      status: "expired",
      resolvedAt: expiry,
    })
    const event = result.state.members[0].history[0]
    expect(getActorName(result.state.members, event.byId)).toBe("자동 처리")
    expect(reconcileTransfer(result.state, expiry)).toBe(result.state)
    expect(run(state, owner.id, request, "password", expiry).changed).toBe(true)
  })

  it("수신자가 탈퇴하거나 권한을 잃으면 요청을 자동 취소한다", () => {
    const { state, accept } = setup()
    const removed = run(state, owner.id, demote).state
    expect(removed.transfer?.status).toBe("cancelled")
    expect(
      removed.members.find((m) => m.id === manager.id)?.history[1].action
    ).toBe("demote")
    const departed = withdrawMember(
      manager,
      state.members,
      "password",
      true,
      at
    )
    const stale = {
      ...state,
      members: state.members.map((m) => (m.id === manager.id ? departed : m)),
    }
    const result = run(stale, manager.id, accept)
    expect(result.changed).toBe(false)
    expect(result.state.transfer?.status).toBe("cancelled")
    expect(getActorName(result.state.members, manager.id)).toBe("탈퇴한 회원")
  })
})
