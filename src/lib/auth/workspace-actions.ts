"use server"

// 공간 만들기·초대·삭제. 권한과 조건은 DB 함수가 다시 검사합니다.
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { createSupabaseClient } from "@/lib/supabase/server"
import {
  companySchema,
  inviteToken,
  profileSchema,
} from "@/lib/validations/auth"

import { homeFor } from "./navigation"
import { getViewer, requireMember, requireOwner } from "./session"

const failed = "처리하지 못했습니다. 새로고침한 뒤 다시 시도해 주세요."
const invalidInvite =
  "초대 링크가 만료되었거나 꺼졌습니다. 새 링크를 받아 주세요."
const kinds = z.enum(["company", "personal"])

// 아직 공간이 없는 Google 계정만 만들거나 참여할 수 있습니다.
async function applicantClient() {
  const viewer = await getViewer()
  if (viewer.status !== "applicant") redirect(homeFor(viewer.status))
  return createSupabaseClient({ writeCookies: true })
}

export async function createWorkspace(
  kind: "company" | "personal",
  values: { companyName?: string; name: string }
) {
  const personal = kinds.parse(kind) === "personal"
  // 개인 공간의 이름은 본인 이름입니다.
  const parsed = personal
    ? profileSchema.safeParse(values)
    : companySchema.safeParse(values)
  if (!parsed.success) return parsed.error.issues[0].message
  const client = await applicantClient()
  const { error } = await client.rpc("create_workspace", {
    p_kind: kind,
    p_company_name:
      "companyName" in parsed.data
        ? (parsed.data.companyName as string)
        : parsed.data.name,
    p_name: parsed.data.name,
  })
  if (error) return failed
  revalidatePath("/", "layout")
  redirect("/quotes")
}

export async function joinWithInvite(link: string, name: string) {
  const token = typeof link === "string" ? inviteToken(link) : null
  if (!token) return invalidInvite
  const parsed = profileSchema.safeParse({ name })
  if (!parsed.success) return parsed.error.issues[0].message
  const client = await applicantClient()
  const { error } = await client.rpc("join_with_invite", {
    p_token: token,
    p_name: parsed.data.name,
  })
  if (error) return error.message === "invalid_invite" ? invalidInvite : failed
  revalidatePath("/account/status")
  redirect("/account/status")
}

// 반환값: ok | recheck | mfa | name | failed
export async function closeSpace(name: string) {
  const member = await requireMember()
  if (member.role !== "owner" || typeof name !== "string") return "failed"
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("close_company", { p_name: name })
  if (error) return "failed"
  if (data === "ok") revalidatePath("/", "layout")
  return data
}

export async function restoreSpace() {
  const viewer = await getViewer()
  if (viewer.status !== "closed") redirect(homeFor(viewer.status))
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("restore_company")
  if (error || data !== "ok") return false
  revalidatePath("/", "layout")
  redirect("/quotes")
}

export async function createInvite() {
  await requireOwner()
  const client = await createSupabaseClient()
  const { error } = await client.rpc("create_invite")
  revalidatePath("/admin/users")
  return !error
}

export async function revokeInvite() {
  await requireOwner()
  const client = await createSupabaseClient()
  const { error } = await client.rpc("revoke_invite")
  revalidatePath("/admin/users")
  return !error
}
