import "server-only"

import { createClient } from "@supabase/supabase-js"

import { supabaseConfig } from "./config"
import type { Database } from "./database.types"

// 고객 발행본·비공개 파일 등 서버 전용 처리에만 사용합니다.
export function createAdminClient() {
  const { url } = supabaseConfig()
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key) throw new Error("서버 전용 Supabase 설정이 필요합니다.")
  return createClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}
