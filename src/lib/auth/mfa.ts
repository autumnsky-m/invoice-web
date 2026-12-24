import "server-only"

import { createSupabaseClient } from "@/lib/supabase/server"

import { notFound } from "next/navigation"
import { getAccountState } from "./account"
import { ownerVerified, requireMember } from "./session"

// 이미 등록된 기기의 Supabase 이름을 그대로 두고 화면에 표시할 이름만 바꿉니다.
function deviceLabel(name: string | undefined, index: number) {
  if (name === "기본 인증 앱") return "기본 기기"
  if (name === "예비 인증 앱") return "예비 기기"
  return name || `Google OTP 기기 ${index + 1}`
}

export async function loadOwnerFactors({ writeCookies = false } = {}) {
  const member = await requireMember()
  const incoming = member.role !== "owner"
  const account = incoming ? await getAccountState() : null
  if (
    incoming &&
    (member.role !== "admin" ||
      account?.transfer?.status !== "pending" ||
      account.transfer.sender)
  )
    notFound()
  const client = await createSupabaseClient({ writeCookies })
  const { data, error } = await client.auth.mfa.listFactors()
  if (error) return null
  const verified = account?.verified ?? (await ownerVerified())
  const authenticators = data.totp.map(({ id, friendly_name }, i) => ({
    id,
    label: deviceLabel(friendly_name, i),
  }))
  const unfinished = data.all.filter(
    (f) => f.factor_type === "totp" && f.status === "unverified"
  )
  const canEnroll =
    data.totp.length === 0
      ? !data.all.some((f) => f.status === "verified")
      : verified && data.totp.length < 2
  return { incoming, client, verified, authenticators, unfinished, canEnroll }
}
