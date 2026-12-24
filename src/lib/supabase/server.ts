import "server-only"

import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

import { cookieOptions, supabaseConfig } from "./config"
import type { Database } from "./database.types"

export async function createSupabaseClient({
  writeCookies = false,
}: { writeCookies?: boolean } = {}) {
  const store = await cookies()
  const { url, key } = supabaseConfig()
  return createServerClient<Database>(url, key, {
    cookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll(values) {
        // 서버 컴포넌트는 쿠키를 쓸 수 없습니다. 갱신은 Proxy가 처리합니다.
        if (!writeCookies) return
        for (const { name, value, options } of values) {
          store.set(name, value, options)
        }
      },
    },
  })
}
