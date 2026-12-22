export const statusLabels = {
  pending: "승인 대기",
  approved: "이용 중",
  rejected: "거절",
  suspended: "이용 중지",
  withdrawn: "탈퇴",
} as const

export const roleLabels = {
  owner: "대표 관리자",
  admin: "관리자",
  member: "일반 회원",
} as const
export type MemberRole = keyof typeof roleLabels

const reviewLabels = {
  approve: "승인",
  reject: "거절",
  suspend: "이용 중지",
  reactivate: "재활성화",
} as const

const roleActionLabels = {
  promote: "관리자 지정",
  demote: "관리자 해제",
  requestTransfer: "대표 관리자 이관 요청",
} as const
export type RoleAction = keyof typeof roleActionLabels
export type ReviewAction = keyof typeof reviewLabels
export const actionLabels = { ...reviewLabels, ...roleActionLabels }
export const eventLabels = {
  ...actionLabels,
  withdraw: "회원 탈퇴",
  accepted: "대표 관리자 이관 수락",
  rejected: "대표 관리자 이관 거절",
  cancelled: "대표 관리자 이관 취소",
  expired: "대표 관리자 이관 만료",
} as const
export const withdrawnName = "탈퇴한 회원"

export type MemberAction = keyof typeof actionLabels
export type MemberStatus = keyof typeof statusLabels
export type Member = {
  id: string
  name: string
  signupName: string
  photo: string | null
  email: string
  role: MemberRole
  status: MemberStatus
  hasPassword: boolean
  googleEmail: string | null
  requestedAt: string
  history: {
    action: keyof typeof eventLabels
    byId: string | null
    at: string
    fromRole?: MemberRole
    toRole?: MemberRole
    transferId?: string
  }[]
}

const transitions: Record<MemberStatus, ReviewAction[]> = {
  pending: ["approve", "reject"],
  approved: ["suspend"],
  rejected: [],
  suspended: ["reactivate"],
  withdrawn: [],
}
const target: Record<ReviewAction, MemberStatus> = {
  approve: "approved",
  reject: "rejected",
  suspend: "suspended",
  reactivate: "approved",
}

export function canManageMembers(member: Member) {
  return (
    (member.role === "owner" || member.role === "admin") &&
    member.status === "approved"
  )
}

export function availableActions(
  member: Member,
  viewer: Member,
  transferPending = false
): MemberAction[] {
  if (!canManageMembers(viewer) || viewer.id === member.id) return []
  if (viewer.role === "owner" && member.status === "approved") {
    if (member.role === "admin")
      return transferPending ? ["demote"] : ["requestTransfer", "demote"]
    if (member.role === "member") return ["promote", "suspend"]
  }
  return member.role === "member" ? transitions[member.status] : []
}

export function reviewMember(
  actor: Member,
  member: Member,
  action: ReviewAction,
  at: string
) {
  if (
    !canManageMembers(actor) ||
    actor.id === member.id ||
    member.role !== "member" ||
    !transitions[member.status].includes(action)
  )
    return member
  return {
    ...member,
    status: target[action],
    history: [{ action, byId: actor.id, at }, ...member.history],
  }
}

export function filterMembers(
  members: Member[],
  status: MemberStatus | "all",
  search: string,
  role: MemberRole | "all" = "all"
) {
  const term = search.trim().toLowerCase()
  return members
    .filter(
      (member) =>
        (status === "all" || member.status === status) &&
        (role === "all" ||
          (member.status !== "withdrawn" && member.role === role)) &&
        [member.name, member.signupName, member.email, member.googleEmail].some(
          (value) => value?.toLowerCase().includes(term)
        )
    )
    .sort(
      (a, b) =>
        Number(b.status === "pending") - Number(a.status === "pending") ||
        b.requestedAt.localeCompare(a.requestedAt)
    )
}

export function canDisconnectGoogle(member: Member) {
  return (
    member.status === "approved" && !!member.googleEmail && member.hasPassword
  )
}

export type ProfileChanges = Pick<Member, "name" | "photo">
export type WithdrawalMethod = "password" | "google"

export function updateProfile(member: Member, changes: ProfileChanges): Member {
  const name = changes.name.trim()
  if (member.status !== "approved" || !name) return member
  return { ...member, name, photo: changes.photo }
}

export function getActorName(members: Member[], byId: string | null) {
  if (byId === null) return "자동 처리"
  const actor = members.find((member) => member.id === byId)
  if (!actor) return "확인할 수 없는 회원"
  return actor.status === "withdrawn" ? withdrawnName : actor.name
}

export function canWithdraw(member: Member, members: Member[]) {
  if (member.status !== "approved" || member.role === "owner") return false
  return (
    member.role === "member" ||
    members.some(
      (other) =>
        other.id !== member.id &&
        other.role === "owner" &&
        canManageMembers(other)
    )
  )
}

export function canVerify(member: Member, method: WithdrawalMethod | null) {
  return (
    (method === "password" && member.hasPassword) ||
    (method === "google" && !!member.googleEmail)
  )
}

// 본인 확인 방법과 최종 동의를 검증하는 화면 예시입니다. 실제 재인증은 서버에서 처리합니다.
export function withdrawMember(
  member: Member,
  members: Member[],
  method: WithdrawalMethod | null,
  consent: boolean,
  at: string
): Member {
  if (!canWithdraw(member, members) || !consent || !canVerify(member, method))
    return member

  // 견적과 처리 이력에 남는 회원 ID는 유지하고 계정 식별 정보는 모두 제거합니다.
  return {
    id: member.id,
    role: "member",
    status: "withdrawn",
    name: withdrawnName,
    signupName: "",
    photo: null,
    email: "",
    googleEmail: null,
    hasPassword: false,
    requestedAt: member.requestedAt,
    history: [{ action: "withdraw", byId: member.id, at }, ...member.history],
  }
}
