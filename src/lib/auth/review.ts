"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { createSupabaseClient } from "@/lib/supabase/server"
import { requireOwner } from "./session"

const request = z.object({
  id: z.uuid(),
  action: z.enum(["approve", "reject", "suspend", "reactivate"]),
})

export async function reviewMembership(id: string, action: string) {
  const owner = await requireOwner()
  const parsed = request.safeParse({ id, action })
  if (!parsed.success || owner.id === id) return "invalid"
  const client = await createSupabaseClient()
  const { error } = await client.rpc("review_membership", {
    p_member_id: id,
    p_action: parsed.data.action,
  })
  if (error && error.code !== "22023" && error.code !== "42501") return "failed"
  revalidatePath("/admin", "layout")
  return error ? "stale" : "ok"
}
