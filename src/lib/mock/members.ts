import "server-only"
import { applyRoleCommand, type MemberDirectoryState } from "@/lib/ownership"
import { withdrawnName, type Member } from "@/lib/members"

// 화면 검토 전용입니다. 인증 연동 시 서버가 확인한 세션과 회원 정보로 교체합니다.
export const previewMembers: Member[] = [
  {
    id: "admin",
    name: "김지원",
    signupName: "김지원",
    photo: null,
    email: "jiwon@example.com",
    role: "owner",
    status: "approved",
    hasPassword: true,
    googleEmail: null,
    requestedAt: "2026-12-01",
    history: [],
  },
  {
    id: "member",
    name: "서윤",
    signupName: "이서윤",
    photo: null,
    email: "seoyun@example.com",
    role: "member",
    status: "approved",
    hasPassword: true,
    googleEmail: "seoyun.work@example.com",
    requestedAt: "2026-12-15",
    history: [{ action: "approve", byId: "admin", at: "2026-12-16" }],
  },
  {
    id: "google",
    name: "박도현",
    signupName: "박도현",
    photo: null,
    email: "dohyun@example.com",
    role: "member",
    status: "approved",
    hasPassword: false,
    googleEmail: "dohyun@example.com",
    requestedAt: "2026-12-17",
    history: [{ action: "approve", byId: "admin", at: "2026-12-18" }],
  },
  {
    id: "waiting",
    name: "윤하은",
    signupName: "윤하은",
    photo: null,
    email: "haeun@example.com",
    role: "member",
    status: "pending",
    hasPassword: false,
    googleEmail: "haeun@example.com",
    requestedAt: "2026-12-22",
    history: [],
  },
  {
    id: "new",
    name: "최민준",
    signupName: "최민준",
    photo: null,
    email: "minjun@example.com",
    role: "member",
    status: "pending",
    hasPassword: true,
    googleEmail: null,
    requestedAt: "2026-12-21",
    history: [],
  },
  {
    id: "stopped",
    name: "오지우",
    signupName: "오지우",
    photo: null,
    email: "jiwoo@example.com",
    role: "member",
    status: "suspended",
    hasPassword: true,
    googleEmail: null,
    requestedAt: "2026-12-12",
    history: [
      { action: "suspend", byId: "admin", at: "2026-12-20" },
      { action: "approve", byId: "admin", at: "2026-12-13" },
    ],
  },
  {
    id: "denied",
    name: "한유진",
    signupName: "한유진",
    photo: null,
    email: "yujin@example.com",
    role: "member",
    status: "rejected",
    hasPassword: true,
    googleEmail: null,
    requestedAt: "2026-12-09",
    history: [{ action: "reject", byId: "admin", at: "2026-12-10" }],
  },
  {
    id: "former",
    name: withdrawnName,
    signupName: "",
    photo: null,
    email: "",
    role: "member",
    status: "withdrawn",
    hasPassword: false,
    googleEmail: null,
    requestedAt: "2026-12-03",
    history: [
      { action: "withdraw", byId: "former", at: "2026-12-15" },
      { action: "approve", byId: "admin", at: "2026-12-04" },
    ],
  },
  {
    id: "manager",
    name: "정유진",
    signupName: "정유진",
    photo: null,
    email: "yujin.jeong@example.com",
    role: "admin",
    status: "approved",
    hasPassword: true,
    googleEmail: "yujin.jeong@example.com",
    requestedAt: "2026-12-09",
    history: [
      {
        action: "promote",
        byId: "admin",
        at: "2026-12-14",
        fromRole: "member",
        toRole: "admin",
      },
      { action: "approve", byId: "admin", at: "2026-12-10" },
    ],
  },
]

export function selectedPreviewAccount() {
  const id =
    process.env.NODE_ENV === "production"
      ? "member"
      : (process.env.ACCOUNT_PREVIEW_MEMBER ?? "admin")
  return previewMembers.find(
    (member) => member.id === (id === "former-owner" ? "admin" : id)
  )
}

export function getPreviewAccount() {
  const account = selectedPreviewAccount()
  return account?.status === "approved" ? account : previewMembers[1]
}

export const previewGoogleEmail = "jiwon.work@example.com"

// 수신자와 이관 완료 후 기존 대표의 화면을 각각 독립적인 예시로 제공합니다.
export function createPreviewDirectory(account: Member): MemberDirectoryState {
  const initial = { members: previewMembers, transfer: null }
  const completed = process.env.ACCOUNT_PREVIEW_MEMBER === "former-owner"
  if (account.id !== "manager" && !completed) return initial
  const now = Date.now()
  const pending = applyRoleCommand(
    initial,
    "admin",
    {
      action: "requestTransfer",
      memberId: "manager",
    },
    "password",
    new Date(now - 60_000).toISOString()
  ).state
  if (!completed || !pending.transfer) return pending
  return applyRoleCommand(
    pending,
    "manager",
    {
      action: "accept",
      transferId: pending.transfer.id,
    },
    "google",
    new Date(now).toISOString()
  ).state
}
