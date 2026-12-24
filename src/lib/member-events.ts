import { getActorName, type Member } from "./members"

type Event = Member["history"][number] & { actor: string; targets: string[] }

// 이관 요청과 결과는 각각 양쪽 회원에게 기록됩니다. 같은 단계는 한 줄로 묶습니다.
export function memberEvents(
  members: Member[],
  removedHistory: Member["history"] = []
) {
  const events: Event[] = []
  const transfers = new Map<string, Event>()
  for (const member of [
    ...members,
    { id: undefined, history: removedHistory },
  ]) {
    for (const entry of member.history) {
      const key = entry.transferId && entry.transferId + ":" + entry.action
      const existing = key && transfers.get(key)
      const name =
        member.id === undefined
          ? "삭제된 회원"
          : getActorName(members, member.id)
      if (existing) {
        existing.targets.push(name)
        continue
      }
      const event = {
        ...entry,
        actor:
          entry.action === "setup"
            ? "초기 설정"
            : getActorName(members, entry.byId),
        targets: [name],
      }
      events.push(event)
      if (key) transfers.set(key, event)
    }
  }
  return events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
}
