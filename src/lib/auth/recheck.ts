import "server-only"
import { createClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { z } from "zod"
import { cookieOptions, supabaseConfig } from "@/lib/supabase/config"
import type { Database } from "@/lib/supabase/database.types"

export const recheckCookie = "invoice-recheck"
const verifier = "invoice-proof-code-verifier"

// 재확인용 PKCE 검증값만 쿠키에 보관한다. 두 번째 로그인 세션은 요청 메모리에서만 사용한다.
export async function proofClient() {
  const store = await cookies()
  const { url, key } = supabaseConfig()
  const values = new Map<string, string>()
  return createClient<Database>(url, key, {
    auth: {
      flowType: "pkce",
      storageKey: "invoice-proof",
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storage: {
        getItem(name) {
          return name === verifier
            ? (store.get(name)?.value ?? null)
            : (values.get(name) ?? null)
        },
        setItem(name, value) {
          if (name === verifier)
            store.set(name, value, { ...cookieOptions, maxAge: 600 })
          else values.set(name, value)
        },
        removeItem(name) {
          if (name === verifier) store.delete(name)
          else values.delete(name)
        },
      },
    },
  })
}

export async function finishRecheck(code: string | null, challenge: string) {
  if (!code || !z.uuid().safeParse(challenge).success) return false
  const client = await proofClient()
  const { error } = await client.auth.exchangeCodeForSession(code)
  if (error) return false
  try {
    const result = await client.rpc("confirm_recheck", {
      p_challenge: challenge,
    })
    return !result.error && result.data === true
  } finally {
    await client.auth.signOut({ scope: "local" })
  }
}
