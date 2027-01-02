import "server-only"

import { headers } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { cache } from "react"
import { z } from "zod"

import { createSupabaseClient } from "@/lib/supabase/server"
import { photoUrl } from "./account"
import { homeFor, loginPath } from "./navigation"

const role = z.enum(["owner", "admin", "member"])
const company = z.object({
  kind: z.enum(["company", "personal"]),
  name: z.string(),
})
const membership = z.union([
  z.object({
    status: z.literal("approved"),
    id: z.uuid(),
    name: z.string().min(1),
    signupName: z.string().min(1),
    photoId: z.uuid().nullish(),
    role,
    company,
  }),
  z.object({
    status: z.literal("closed"),
    role,
    company,
    purgeAt: z.string(),
  }),
  z.object({
    status: z.enum(["pending", "rejected", "suspended", "withdrawn"]),
  }),
])
const signedOut = { status: "signed-out" } as const
const unavailable = { status: "unavailable" } as const

// React cache는 같은 요청 내 페이지·레이아웃만 공유합니다. 권한은 매 요청마다 DB가 결정합니다.
export const getViewer = cache(async () => {
  const client = await createSupabaseClient()
  const { data, error } = await client.auth.getClaims()
  if (error && (error.status ?? 0) >= 500) return unavailable
  const claims = data?.claims
  if (!claims?.sub || !claims.email) return signedOut

  const result = await client.rpc("my_membership")
  if (result.error) {
    if (result.error.code === "42501" || result.status === 401) return signedOut
    return unavailable
  }
  if (result.data === null) {
    // Google 이름은 신청서의 초깃값으로만 사용합니다.
    const name: unknown =
      claims.user_metadata?.full_name ?? claims.user_metadata?.name
    return {
      status: "applicant",
      email: claims.email,
      name: typeof name === "string" ? name.trim() : "",
    } as const
  }
  const parsed = membership.safeParse(result.data)
  if (!parsed.success) return unavailable
  if (parsed.data.status !== "approved")
    return { ...parsed.data, email: claims.email }
  const { photoId, ...member } = parsed.data
  return {
    ...member,
    photo: photoUrl(photoId),
    email: claims.email,
    hasMfa: claims.aal === "aal2",
  }
})

export async function requireMember() {
  const viewer = await getViewer()
  if (viewer.status === "signed-out")
    redirect(loginPath((await headers()).get("referer"), true))
  if (viewer.status !== "approved") redirect(homeFor(viewer.status))
  return viewer
}

// 인증 앱 설정 화면에서도 승인된 대표 관리자만 허용합니다.
// 개인 공간은 회원 관리와 2단계 인증이 없습니다.
export const requireOwnerAccount = cache(async () => {
  const member = await requireMember()
  if (member.role !== "owner" || member.company.kind !== "company") notFound()
  return member
})

export const ownerVerified = cache(async () => {
  const member = await requireOwnerAccount()
  if (!member.hasMfa) return false
  // profiles 조회 정책이 현재 세션과 인증 앱 등록까지 재확인합니다.
  const client = await createSupabaseClient()
  const { data, error } = await client
    .from("profiles")
    .select("id")
    .eq("id", member.id)
    .maybeSingle()
  if (error) throw new Error("관리자 권한을 확인할 수 없습니다.")
  return data?.id === member.id
})

export const requireOwner = cache(async () => {
  const member = await requireOwnerAccount()
  if (!(await ownerVerified())) redirect("/account/mfa")
  return member
})

export async function getTeam() {
  await requireMember()
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("team_members")
  if (error || !data.some((row) => row.is_self))
    throw new Error("팀원 목록을 불러오지 못했습니다.")
  return data
    .filter((row) => !row.is_self)
    .map((row) => ({
      name: row.name,
      role: role.parse(row.role),
      photo: photoUrl(row.photo_id),
    }))
}

const invite = z.object({ token: z.string(), expiresAt: z.string() }).nullable()

// 관리자 페이지에서 씁니다. 쓸 수 있는 링크가 없으면 null입니다.
export async function getInvite() {
  await requireOwner()
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("invite_state")
  const parsed = invite.safeParse(data)
  if (error || !parsed.success)
    throw new Error("초대 링크를 불러오지 못했습니다.")
  return parsed.data
}

// 쓸 수 없는 링크면 null입니다.
export async function getInvitePreview(token: string) {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("invite_preview", { p_token: token })
  if (error) throw new Error("초대를 확인하지 못했습니다.")
  return data as string | null
}
