import "server-only"

import { cookies } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { cache } from "react"

import { expireMembers } from "@/lib/member-retention"
import {
  canManageMembers,
  type Member,
  type WithdrawalMethod,
} from "@/lib/members"
import {
  applyRoleCommand,
  reconcileTransfer,
  type MemberDirectoryState,
} from "@/lib/ownership"

import {
  createPreviewDirectory,
  getPreviewAccount,
  selectedPreviewAccount,
} from "./members"

// 수신자 예시에서 주소를 직접 열어도 브라우저별 수락 결과를 확인할 수 있게 합니다.
// 실제 인증에 쓰지 않습니다. 개발 서버를 종료하면 예시 응답은 사라집니다.
const receipt = "preview_transfer"
type Demo = {
  pending: MemberDirectoryState
  results: Map<string, MemberDirectoryState>
}
const local = globalThis as typeof globalThis & { transferDemo?: Demo }

export const getPreviewState = cache(async () => {
  const account = getPreviewAccount()
  let directory: MemberDirectoryState
  if (process.env.NODE_ENV === "development" && account.id === "manager") {
    const demo = (local.transferDemo ??= {
      pending: createPreviewDirectory(account),
      results: new Map(),
    })
    const key = (await cookies()).get(receipt)?.value
    directory = reconcileTransfer(
      (key && demo.results.get(key)) || demo.pending,
      new Date().toISOString()
    )
  } else {
    directory = createPreviewDirectory(account)
  }
  const viewer = directory.members.find((m) => m.id === account.id)!
  return { viewer, directory }
})

export async function answerPreviewTransfer(
  id: string,
  action: "accept" | "reject",
  method: WithdrawalMethod | null
) {
  if (
    process.env.NODE_ENV !== "development" ||
    (action !== "accept" && action !== "reject")
  )
    return false
  const { viewer, directory } = await getPreviewState()
  if (viewer.id !== "manager" || viewer.role !== "admin" || !local.transferDemo)
    return false
  const result = applyRoleCommand(
    directory,
    viewer.id,
    { transferId: id, action },
    method,
    new Date().toISOString()
  )
  if (!result.changed) return false
  const key = crypto.randomUUID()
  const { results } = local.transferDemo
  if (results.size >= 100) results.delete(results.keys().next().value!)
  results.set(key, result.state)
  const jar = await cookies()
  jar.set(receipt, key, {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
  })
  const updated = result.state.members.find((m) => m.id === viewer.id)!
  return {
    role: updated.role,
    transfer: personalPreview(updated, result.state).initial.transfer,
  }
}

// 업무 화면의 공통 레이아웃에는 본인의 계정과 수신한 요청만 전달합니다. 다른 회원의 식별자와 처리 이력도 제외합니다.
export function personalPreview(
  viewer: Member,
  { members, transfer }: MemberDirectoryState
) {
  const incoming =
    transfer?.toId === viewer.id ? { ...transfer, fromId: "" } : null
  return {
    initial: { members: [{ ...viewer, history: [] }], transfer: incoming },
    otherOwner: members.some((m) => m.id !== viewer.id && canManageMembers(m)),
  }
}

// 팀원 목록을 열 때만 허용한 세 필드를 보냅니다. 본인은 탭에서 수정한 프로필을 사용합니다.
export async function getPreviewTeammates() {
  // 기존 예시 계정의 대체값으로 미승인 회원이 팀원 목록을 열 수 없어야 합니다.
  const account = selectedPreviewAccount()
  if (!account || account.status === "withdrawn") redirect("/login")
  if (account.status !== "approved")
    redirect(`/account/status?example=${account.status}`)
  const { viewer, directory } = await getPreviewState()
  if (viewer.id !== account.id || viewer.status !== "approved") notFound()
  return directory.members
    .filter((member) => member.status === "approved" && member.id !== viewer.id)
    .map(({ name, photo, role }) => ({ name, photo, role }))
}

export const requirePreviewOwner = cache(async () => {
  if (process.env.NODE_ENV !== "development") notFound()
  const state = await getPreviewState()
  if (!canManageMembers(state.viewer)) redirect("/quotes")
  const now = Date.now()
  return { ...state, now, directory: expireMembers(state.directory, now) }
})
