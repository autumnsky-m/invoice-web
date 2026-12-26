"use server"

import { revalidatePath } from "next/cache"
import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"

import { returnCookie } from "@/config/auth"
import { cookieOptions, supabaseConfig } from "@/lib/supabase/config"
import { createSupabaseClient } from "@/lib/supabase/server"
import { googleApplicationSchema } from "@/lib/validations/auth"

import { homeFor, loginOrigin, returnPath } from "./navigation"
import { getViewer, requireMember, requireOwner } from "./session"
import { proofClient, recheckCookie } from "./recheck"

export async function signInWithGoogle(form: FormData) {
  return googleLogin(form, false)
}

export async function recheckGoogle(form: FormData) {
  return googleLogin(form, true)
}

async function googleLogin(form: FormData, recheck: boolean) {
  const origin = loginOrigin((await headers()).get("origin"))
  if (!origin) redirect("/login?error=origin")
  const store = await cookies()
  const next = returnPath(form.get("next"))
  if (recheck) {
    if (next === "/admin/roles") await requireOwner()
    else await requireMember()
    const session = await createSupabaseClient()
    const proof = await session.rpc("start_recheck")
    if (proof.error || !proof.data) redirect("/account/settings?check=failed")
    store.set(recheckCookie, proof.data, { ...cookieOptions, maxAge: 600 })
  } else store.delete(recheckCookie)
  const client = recheck
    ? await proofClient()
    : await createSupabaseClient({ writeCookies: true })
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: origin + "/auth/callback",
      queryParams: { prompt: "select_account" },
    },
  })
  if (error || !data.url) redirect("/login?error=service")
  store.set(returnCookie, next, {
    ...cookieOptions,
    maxAge: 600,
  })
  const destination = new URL(data.url)
  if (
    destination.origin !== new URL(supabaseConfig().url).origin ||
    destination.pathname !== "/auth/v1/authorize"
  )
    redirect("/login?error=service")
  redirect(destination.href as import("next").Route)
}

export async function applyForMembership(name: string) {
  const viewer = await getViewer()
  if (viewer.status !== "applicant") redirect(homeFor(viewer.status))
  const parsed = googleApplicationSchema.safeParse({ name })
  if (!parsed.success) return parsed.error.issues[0].message
  const client = await createSupabaseClient({ writeCookies: true })
  const { error } = await client.rpc("apply_membership", {
    p_name: parsed.data.name,
  })
  if (error)
    return "가입 신청을 저장하지 못했습니다. 다시 로그인한 뒤 시도해 주세요."
  revalidatePath("/account/status")
  redirect("/account/status")
}

export async function signOut() {
  const client = await createSupabaseClient({ writeCookies: true })
  // local 범위는 서버에 알리기 전에 이 기기의 세션부터 지웁니다.
  // 폐기 요청이 실패해도 로그아웃된 상태이므로 복구본 정리까지 이어 갑니다.
  await client.auth.signOut({ scope: "local" })
  const store = await cookies()
  store.delete(returnCookie)
  store.delete(recheckCookie)
  revalidatePath("/", "layout")
  return { ok: true } as const
}
