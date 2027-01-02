"use server"

import { revalidatePath } from "next/cache"
import sharp from "sharp"
import { z } from "zod"
import { profilePhotoSize } from "@/lib/profile-photo"
import { createAdminClient } from "@/lib/supabase/admin"
import { createSupabaseClient } from "@/lib/supabase/server"
import { supabaseConfig } from "@/lib/supabase/config"
import { profileSchema } from "@/lib/validations/auth"
import { requireMember, requireOwner } from "./session"

// DB 상태는 이미 반영됐다. 호출에 실패해도 삭제 큐를 유지해 예약 작업에서 재시도한다.
async function cleanUp() {
  try {
    const { data, error } = await createAdminClient().rpc("cleanup_ticket")
    if (error || !data) return false
    const response = await fetch(
      supabaseConfig().url + "/functions/v1/member-cleanup",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket: data }),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }
    )
    return response.ok
  } catch {
    return false
  }
}

async function encodePhoto(photo: string) {
  if (
    typeof photo !== "string" ||
    photo.length > 800000 ||
    !/^data:image\/(webp|png);base64,[A-Za-z0-9+/]+=*$/.test(photo)
  )
    return null
  try {
    const image = sharp(Buffer.from(photo.split(",")[1], "base64"), {
      limitInputPixels: profilePhotoSize ** 2,
      failOn: "warning",
    })
    const info = await image.metadata()
    if (
      !["webp", "png"].includes(info.format) ||
      info.width !== profilePhotoSize ||
      info.height !== profilePhotoSize ||
      (info.pages ?? 1) !== 1
    )
      return null
    return await image.webp({ quality: 90 }).toBuffer()
  } catch {
    return null
  }
}

export async function saveProfile(name: string, photo?: string | null) {
  const member = await requireMember()
  const parsed = profileSchema.safeParse({ name })
  if (!parsed.success) return parsed.error.issues[0].message
  let change: { id?: string | null } = {}
  if (photo === null) change = { id: null }
  else if (photo !== undefined) {
    const image = await encodePhoto(photo)
    if (!image) return "사진을 처리할 수 없습니다. 다른 사진을 선택해 주세요."
    const id = crypto.randomUUID()
    const { error } = await createAdminClient()
      .storage.from("profile-photos")
      .upload(`${member.id}/${id}.webp`, image, {
        contentType: "image/webp",
        upsert: false,
      })
    if (error) return "사진을 저장하지 못했습니다. 다시 시도해 주세요."
    change = { id }
  }
  const client = await createSupabaseClient()
  const { error } = await client.rpc("save_profile", {
    p_name: parsed.data.name,
    p_photo: change,
  })
  if (error)
    return "프로필을 저장하지 못했습니다. 새로고침 후 다시 시도해 주세요."
  if (photo !== undefined && member.photo) await cleanUp()
  revalidatePath("/", "layout")
  return null
}

const changes = z.enum([
  "promote",
  "demote",
  "requestTransfer",
  "cancel",
  "accept",
  "decline",
  "remove",
  "purge",
  "withdraw",
])

export async function changeMember(
  action: string,
  id: string,
  confirmed: boolean
) {
  const parsed = changes.safeParse(action)
  if (!parsed.success || !z.uuid().safeParse(id).success || confirmed !== true)
    return "invalid"
  const self = ["accept", "decline", "withdraw"].includes(action)
  const member = self ? await requireMember() : await requireOwner()
  if (action === "withdraw" && (member.role === "owner" || id !== member.id))
    return "invalid"
  const client = await createSupabaseClient({ writeCookies: true })
  const { data, error } = await client.rpc("member_change", {
    p_action: parsed.data,
    p_id: id,
  })
  if (error) return error.code === "42501" ? "stale" : "failed"
  if (data !== "ok") {
    revalidatePath("/", "layout")
    return data === "recheck" || data === "mfa" ? data : "stale"
  }
  const cleaned =
    !["remove", "purge", "withdraw"].includes(action) || (await cleanUp())
  if (action === "withdraw") {
    await client.auth.signOut({ scope: "local" })
    return cleaned ? "ok" : "queued"
  }
  revalidatePath("/", "layout")
  return cleaned ? "ok" : "queued"
}

// 삭제 예정인 회사의 구성원이 기다리지 않고 나갑니다.
export async function leaveClosedSpace() {
  const client = await createSupabaseClient({ writeCookies: true })
  const { data, error } = await client.rpc("leave_closed_company")
  if (error || data !== "ok") return null
  const cleaned = await cleanUp()
  await client.auth.signOut({ scope: "local" })
  return cleaned ? ("done" as const) : ("queued" as const)
}

export async function signOutOthers() {
  await requireMember()
  const client = await createSupabaseClient({ writeCookies: true })
  const { error } = await client.auth.signOut({ scope: "others" })
  revalidatePath("/account/settings")
  return !error
}
