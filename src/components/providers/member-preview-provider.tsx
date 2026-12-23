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

import { respondToTransfer } from "@/app/(operator)/account/settings/transfer-action"
import {
  canDisconnectGoogle,
  canVerify,
  canManageMembers,
  updateProfile,
  withdrawMember,
  type ProfileChanges,
  type WithdrawalMethod,
  type Member,
  type DirectoryAction,
} from "@/lib/members"
import {
  expireMembers,
  nextRemovalTick,
  reviewDirectory,
} from "@/lib/member-retention"
import {
  applyRoleCommand,
  reconcileTransfer,
  type MemberDirectoryState,
  type RoleCommand,
} from "@/lib/ownership"

type PreviewState = MemberDirectoryState & {
  now: number
  otherOwner: boolean
  viewer: Member
  review: (id: string, action: DirectoryAction) => boolean
  changeRole: (
    command: RoleCommand,
    method: WithdrawalMethod | null
  ) => Promise<boolean>
  previewConnection: (email: string | null) => void
  saveProfile: (changes: ProfileChanges) => void
  withdraw: (method: WithdrawalMethod, consent: boolean) => boolean
}

const Preview = createContext<PreviewState | null>(null)

// 이 탭의 운영자 화면에서만 유지하며 실제 회원이나 인증 상태를 변경하지 않습니다.
export function MemberPreviewProvider({
  viewerId,
  otherOwner = false,
  initial,
  initialTime = 0,
  children,
}: {
  otherOwner?: boolean
  viewerId: string
  initialTime?: number
  initial: MemberDirectoryState
  children: ReactNode
}) {
  const [now, setNow] = useState(initialTime)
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
    if (!initialTime) return
    let timer: number
    function refresh() {
      const time = Date.now()
      const next = expireMembers(latest.current, time)
      commit(next)
      setNow(time)
      window.clearTimeout(timer)
      const delay = nextRemovalTick(next.members, time)
      if (Number.isFinite(delay)) timer = window.setTimeout(refresh, delay)
    }
    timer = window.setTimeout(refresh, 0)
    window.addEventListener("focus", refresh)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("focus", refresh)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [initialTime, members, commit])

  useEffect(() => {
    if (transfer?.status !== "pending") return
    const refresh = () => {
      const current = latest.current
      const request = current.transfer
      if (request && !request.fromId) {
        if (
          request.status === "pending" &&
          Date.now() >= Date.parse(request.expiresAt)
        ) {
          commit({
            ...current,
            transfer: {
              ...request,
              status: "expired",
              resolvedAt: request.expiresAt,
            },
          })
        }
        return
      }
      commit(reconcileTransfer(current, new Date().toISOString()))
    }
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

  async function changeRole(
    command: RoleCommand,
    method: WithdrawalMethod | null
  ) {
    if (command.action === "accept" || command.action === "reject") {
      if (
        !viewer ||
        viewer.role !== "admin" ||
        (command.action === "accept" && !canVerify(viewer, method))
      )
        return false
      const result = await respondToTransfer(
        command.transferId,
        command.action,
        method
      )
      if (!result) return false
      // 이관 응답 후에도 같은 탭에서 편집한 이름·사진과 로그인 방식은 유지합니다.
      const current = latest.current
      commit({
        ...current,
        members: current.members.map((m) =>
          m.id === viewerId ? { ...m, role: result.role } : m
        ),
        transfer: result.transfer,
      })
      return true
    }
    const at = new Date()
    const result = applyRoleCommand(
      expireMembers(latest.current, at.getTime()),
      viewerId,
      command,
      method,
      at.toISOString()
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
    const next = {
      ...current,
      members: current.members.map((m) => (m.id === id ? changed : m)),
    }
    // 내 계정에는 이관 상대가 없으므로 프로필 변경으로 요청을 취소하지 않습니다.
    commit(current.transfer?.fromId ? reconcileTransfer(next, at) : next)
    return true
  }

  function review(id: string, action: DirectoryAction) {
    const time = Date.now()
    const result = reviewDirectory(latest.current, viewerId, id, action, time)
    commit(result.state)
    setNow(time)
    return result.changed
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
      withdrawMember(
        member,
        latest.current.members,
        method,
        consent,
        at,
        otherOwner
      )
    )
  }
  const manager = canManageMembers(viewer)
  return (
    <Preview
      value={{
        viewer,
        now,
        removedHistory: manager ? directory.removedHistory : undefined,
        otherOwner,
        members: manager ? members : [],
        transfer: manager || transfer?.toId === viewer.id ? transfer : null,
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
