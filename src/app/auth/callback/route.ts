import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import type { NextRequest } from "next/server"

import { returnCookie } from "@/config/auth"
import { finishRecheck, recheckCookie } from "@/lib/auth/recheck"
import { returnPath } from "@/lib/auth/navigation"
import { createSupabaseClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  const store = await cookies()
  const next = returnPath(store.get(returnCookie)?.value)
  store.delete(returnCookie)
  const query = request.nextUrl.searchParams
  const proof = store.get(recheckCookie)?.value
  if (proof) {
    store.delete(recheckCookie)
    const done = await finishRecheck(
      query.has("error") ? null : query.get("code"),
      proof
    )
    const back = next === "/admin/roles" ? "/admin/roles" : "/account/settings"
    redirect(`${back}?check=${done ? "done" : "failed"}`)
  }
  if (query.get("error") === "access_denied") redirect("/login?error=cancelled")
  const code = query.get("code")
  if (!code || query.has("error")) redirect("/login?error=callback")
  const client = await createSupabaseClient({ writeCookies: true })
  const { error } = await client.auth.exchangeCodeForSession(code)
  if (error) redirect("/login?error=callback")
  await client.rpc("record_login")
  redirect(next)
}
