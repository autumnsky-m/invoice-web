import {
  availableActions,
  canManageMembers,
  canVerify,
  type Member,
  type MemberRole,
  type RoleAction,
  type WithdrawalMethod,
} from "./members"

export type OwnershipTransfer = {
  id: string
  fromId: string
  toId: string
  requestedAt: string
  expiresAt: string
  resolvedAt: string | null
  status: "pending" | "accepted" | "rejected" | "cancelled" | "expired"
}

export type TransferAction = "accept" | "reject" | "cancel"
export type RoleCommand =
  | { action: RoleAction; memberId: string }
  | { action: TransferAction; transferId: string }

export type MemberDirectoryState = {
  removedHistory?: Member["history"]
  members: Member[]
  transfer: OwnershipTransfer | null
}

const transferDuration = 7 * 24 * 60 * 60 * 1000

type HistoryEntry = Member["history"][number]

function record(
  member: Member,
  entry: HistoryEntry,
  role = member.role
): Member {
  const event =
    member.role === role
      ? entry
      : {
          ...entry,
          fromRole: member.role,
          toRole: role,
        }
  return { ...member, role, history: [event, ...member.history] }
}

// 한 번의 상태 변경으로 요청 양쪽의 이력과 역할을 함께 갱신합니다.
function saveTransfer(
  state: MemberDirectoryState,
  transfer: OwnershipTransfer,
  byId: string | null
): MemberDirectoryState {
  const { status, fromId, toId } = transfer
  const entry: HistoryEntry = {
    action: status === "pending" ? "requestTransfer" : status,
    byId,
    at: transfer.resolvedAt ?? transfer.requestedAt,
    transferId: transfer.id,
  }
  return {
    ...state,
    transfer,
    members: state.members.map((member) => {
      if (member.id !== toId && member.id !== fromId) return member
      if (status !== "accepted") return record(member, entry)
      return record(member, entry, member.id === toId ? "owner" : "admin")
    }),
  }
}

function eligible(members: Member[], id: string, role: MemberRole) {
  return members.some(
    (m) => m.id === id && m.role === role && m.status === "approved"
  )
}

// 대기 중 탭이 비활성화됐더라도 사용자 동작 시에는 기한과 양쪽 자격을 다시 확인합니다.
export function reconcileTransfer(
  state: MemberDirectoryState,
  at: string
): MemberDirectoryState {
  const { transfer, members } = state
  if (!transfer || transfer.status !== "pending") return state
  if (Date.parse(at) >= Date.parse(transfer.expiresAt))
    return saveTransfer(
      state,
      { ...transfer, status: "expired", resolvedAt: transfer.expiresAt },
      null
    )
  if (
    !eligible(members, transfer.fromId, "owner") ||
    !eligible(members, transfer.toId, "admin")
  )
    return saveTransfer(
      state,
      { ...transfer, status: "cancelled", resolvedAt: at },
      null
    )
  return state
}

export function applyRoleCommand(
  state: MemberDirectoryState,
  viewerId: string,
  command: RoleCommand,
  method: WithdrawalMethod | null,
  at: string
) {
  const current = reconcileTransfer(state, at)
  const next = execute(current, viewerId, command, method, at)
  return { state: next, changed: current !== next }
}

function execute(
  state: MemberDirectoryState,
  viewerId: string,
  command: RoleCommand,
  method: WithdrawalMethod | null,
  at: string
): MemberDirectoryState {
  const { members, transfer } = state
  const actor = members.find((m) => m.id === viewerId)
  if (!actor || actor.status !== "approved") return state

  if ("memberId" in command) {
    const target = members.find((m) => m.id === command.memberId)
    if (
      !canManageMembers(actor) ||
      !target ||
      !canVerify(actor, method) ||
      !availableActions(target, actor, transfer?.status === "pending").includes(
        command.action
      )
    )
      return state

    if (command.action === "requestTransfer") {
      return saveTransfer(
        state,
        {
          id: crypto.randomUUID(),
          fromId: actor.id,
          toId: target.id,
          status: "pending",
          requestedAt: at,
          expiresAt: new Date(Date.parse(at) + transferDuration).toISOString(),
          resolvedAt: null,
        },
        actor.id
      )
    }

    const role = command.action === "promote" ? "admin" : "member"
    const updated = record(
      target,
      { action: command.action, byId: actor.id, at },
      role
    )
    return reconcileTransfer(
      {
        ...state,
        members: members.map((member) =>
          member.id === target.id ? updated : member
        ),
      },
      at
    )
  }

  if (
    !transfer ||
    transfer.id !== command.transferId ||
    transfer.status !== "pending"
  )
    return state
  if (command.action === "cancel") {
    if (!canManageMembers(actor) || actor.id !== transfer.fromId) return state
  } else {
    if (actor.role !== "admin" || actor.id !== transfer.toId) return state
    if (command.action === "accept" && !canVerify(actor, method)) return state
  }
  const statuses = {
    cancel: "cancelled",
    accept: "accepted",
    reject: "rejected",
  } as const
  return saveTransfer(
    state,
    {
      ...transfer,
      status: statuses[command.action],
      resolvedAt: at,
    },
    actor.id
  )
}
