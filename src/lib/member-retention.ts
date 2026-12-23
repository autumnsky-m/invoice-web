import {
  availableActions,
  reviewMember,
  type DirectoryAction,
  type Member,
} from "./members"
import { reconcileTransfer, type MemberDirectoryState } from "./ownership"

const day = 24 * 60 * 60 * 1000

export function removalSchedule(member: Member, now: number) {
  if (member.role !== "member") return null
  const { status, history } = member
  if (status !== "withdrawn" && status !== "rejected") return null
  const event = history.find(({ action }) =>
    status === "rejected"
      ? action === "reject"
      : action === "withdraw" || action === "remove"
  )
  if (!event) return null
  // 날짜만 있는 기존 예시 기록은 한국 시각 자정을 기준으로 합니다.
  const start = Date.parse(
    event.at.includes("T") ? event.at : event.at + "T00:00:00+09:00"
  )
  if (!Number.isFinite(start)) return null
  const deadline = start + 30 * day
  return {
    start,
    deadline,
    days: Math.max(0, Math.ceil((deadline - now) / day)),
  }
}

// 각 행의 남은 일수가 바뀌거나 만료되는 가장 가까운 시각만 예약합니다.
export function nextRemovalTick(members: Member[], now: number) {
  let delay = Infinity
  for (const member of members) {
    const schedule = removalSchedule(member, now)
    if (schedule)
      delay = Math.min(delay, (schedule.deadline - now) % day || day)
  }
  return delay
}

type Purge = { member: Member; at: number; actorId: string | null }

function purge(
  state: MemberDirectoryState,
  entries: Purge[]
): MemberDirectoryState {
  if (!entries.length) return state
  const ids = new Set(entries.map(({ member }) => member.id))
  function eraseActors(history: Member["history"]) {
    return history.map((event) => {
      if (event.byId == null || !ids.has(event.byId)) return event
      const copy = { ...event }
      delete copy.byId
      return copy
    })
  }
  const removedHistory: Member["history"] = [...(state.removedHistory ?? [])]
  for (const { member, at, actorId } of entries) {
    removedHistory.push(
      {
        action: actorId === null ? "autoPurge" : "purge",
        byId: actorId,
        at: new Date(at).toISOString(),
      },
      ...member.history
    )
  }
  const { transfer } = state
  return {
    ...state,
    transfer:
      transfer && (ids.has(transfer.fromId) || ids.has(transfer.toId))
        ? null
        : transfer,
    members: state.members
      .filter((m) => !ids.has(m.id))
      .map((m) => ({ ...m, history: eraseActors(m.history) })),
    removedHistory: eraseActors(removedHistory),
  }
}

export function expireMembers(state: MemberDirectoryState, now: number) {
  const expired: Purge[] = []
  for (const member of state.members) {
    const schedule = removalSchedule(member, now)
    if (schedule && schedule.deadline <= now)
      expired.push({ member, at: schedule.deadline, actorId: null })
  }
  return purge(state, expired)
}

export function reviewDirectory(
  state: MemberDirectoryState,
  actorId: string,
  targetId: string,
  action: DirectoryAction,
  now: number
) {
  const current = expireMembers(state, now)
  const actor = current.members.find((m) => m.id === actorId)
  const member = current.members.find((m) => m.id === targetId)
  if (!actor || !member || !availableActions(member, actor).includes(action))
    return { state: current, changed: false }
  if (action === "purge")
    return {
      state: purge(current, [{ member, actorId, at: now }]),
      changed: true,
    }
  const at = new Date(now).toISOString()
  const updated = reviewMember(actor, member, action, at)
  if (updated === member) return { state: current, changed: false }
  const next = {
    ...current,
    members: current.members.map((m) => (m === member ? updated : m)),
  }
  return { state: reconcileTransfer(next, at), changed: true }
}
