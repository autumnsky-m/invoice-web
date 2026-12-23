import type { Member, MemberRole } from "./members"

export type TeamProfile = Pick<Member, "name" | "photo" | "role">

const rank: Record<MemberRole, number> = { owner: 0, admin: 1, member: 2 }

export function teamRows(
  viewer: TeamProfile,
  teammates: TeamProfile[],
  search: string
) {
  const term = search.trim().toLowerCase()
  // 검색이나 정렬이 바뀌어도 동명이인과 본인을 구분합니다. 다른 회원의 ID는 쓰지 않습니다.
  return [viewer, ...teammates]
    .map(({ name, photo, role }, index) => ({
      name,
      photo,
      role,
      index,
      isMe: index === 0,
    }))
    .filter(({ name }) => name.toLowerCase().includes(term))
    .sort(
      (a, b) =>
        rank[a.role] - rank[b.role] || a.name.localeCompare(b.name, "ko")
    )
}
