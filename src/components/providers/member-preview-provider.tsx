"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"

import {
  canDisconnectGoogle,
  canManageMembers,
  reviewMember,
  updateProfile,
  withdrawMember,
  type ProfileChanges,
  type WithdrawalMethod,
  type Member,
  type ReviewAction,
} from "@/lib/members"
import {
  applyRoleCommand,
  reconcileTransfer,
  type MemberDirectoryState,
  type RoleCommand,
} from "@/lib/ownership"

type PreviewState = MemberDirectoryState & {
  viewer: Member
  review: (id: string, action: ReviewAction) => boolean
  changeRole: (command: RoleCommand, method: WithdrawalMethod | null) => boolean
  previewConnection: (email: string | null) => void
  saveProfile: (changes: ProfileChanges) => void
  withdraw: (method: WithdrawalMethod, consent: boolean) => boolean
}

const Preview = createContext<PreviewState | null>(null)

// 이 탭의 운영자 화면에서만 유지하며 실제 회원이나 인증 상태를 변경하지 않습니다.
export function MemberPreviewProvider({
  viewerId,
  initial,
  children,
}: {
  viewerId: string
  initial: MemberDirectoryState
  children: ReactNode
}) {
  const [directory, setDirectory] = useState(initial)
  // 연속으로 확정하거나 만료 시각과 겹칠 때도 직전 처리 결과를 기준으로 검사합니다.
  const latest = useRef(initial)
  const commit = useCallback((next: MemberDirectoryState) => {
    if (next === latest.current) return
    latest.current = next
    setDirectory(next)
  }, [])
  const { transfer, members } = directory

  useEffect(() => {
    if (transfer?.status !== "pending") return
    const refresh = () =>
      commit(reconcileTransfer(latest.current, new Date().toISOString()))
    const timer = window.setTimeout(
      refresh,
      Math.max(0, Date.parse(transfer.expiresAt) - Date.now())
    )
    window.addEventListener("focus", refresh)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("focus", refresh)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [transfer, commit])

  const viewer = members.find((m) => m.id === viewerId)
  if (!viewer || viewer.status === "withdrawn")
    return (
      <p role="status" className="m-auto p-6">
        로그인 화면으로 이동합니다.
      </p>
    )

  function changeRole(command: RoleCommand, method: WithdrawalMethod | null) {
    const result = applyRoleCommand(
      latest.current,
      viewerId,
      command,
      method,
      new Date().toISOString()
    )
    commit(result.state)
    return result.changed
  }

  function update(
    id: string,
    change: (member: Member, actor: Member, at: string) => Member
  ) {
    const current = latest.current
    const actor = current.members.find((m) => m.id === viewerId)
    const target = current.members.find((m) => m.id === id)
    if (!target || !actor || actor.status !== "approved") return false
    const at = new Date().toISOString()
    const changed = change(target, actor, at)
    if (target === changed) return false
    commit(
      reconcileTransfer(
        {
          ...current,
          members: current.members.map((m) => (m.id === id ? changed : m)),
        },
        at
      )
    )
    return true
  }

  function review(id: string, action: ReviewAction) {
    return update(id, (member, actor, at) =>
      reviewMember(actor, member, action, at)
    )
  }

  function previewConnection(email: string | null) {
    update(viewerId, (member) =>
      !email && !canDisconnectGoogle(member)
        ? member
        : { ...member, googleEmail: email }
    )
  }

  function saveProfile(changes: ProfileChanges) {
    update(viewerId, (member) => updateProfile(member, changes))
  }

  function withdraw(method: WithdrawalMethod, consent: boolean) {
    return update(viewerId, (member, _, at) =>
      withdrawMember(member, latest.current.members, method, consent, at)
    )
  }
  const manager = canManageMembers(viewer)
  return (
    <Preview
      value={{
        viewer,
        members: manager ? members : [],
        transfer: manager ? transfer : null,
        changeRole,
        review,
        previewConnection,
        saveProfile,
        withdraw,
      }}
    >
      {children}
    </Preview>
  )
}

export function useMemberPreview() {
  const state = useContext(Preview)
  if (!state) throw new Error("MemberPreviewProvider 안에서 사용해 주세요.")
  return state
}
