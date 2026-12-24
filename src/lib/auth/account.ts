import "server-only"
import { cache } from "react"
import { z } from "zod"
import { createSupabaseClient } from "@/lib/supabase/server"

const state = z.object({
  verified: z.boolean(),
  rechecked: z.boolean(),
  transfer: z
    .object({
      id: z.uuid(),
      sender: z.boolean(),
      recipient: z.uuid().nullable(),
      status: z.enum([
        "pending",
        "accepted",
        "rejected",
        "cancelled",
        "expired",
      ]),
      requestedAt: z.string(),
      expiresAt: z.string(),
      resolvedAt: z.string().nullable(),
    })
    .nullable(),
  logins: z
    .array(
      z.object({ at: z.string(), current: z.boolean(), active: z.boolean() })
    )
    .nullable(),
})
export type AccountState = z.infer<typeof state>

export const getAccountState = cache(async () => {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("account_state")
  const parsed = state.safeParse(data)
  if (error || !parsed.success)
    throw new Error("계정 정보를 확인하지 못했습니다.")
  return parsed.data
})

export function photoUrl(id?: string | null) {
  return id && z.uuid().safeParse(id).success ? `/account/photo/${id}` : null
}
