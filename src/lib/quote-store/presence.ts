import "server-only"

import { z } from "zod"

import { photoUrl } from "@/lib/auth/account"
import { quoteLiveSchema, type QuoteLive } from "@/lib/quote/presence"
import { createSupabaseClient } from "@/lib/supabase/server"

// DB는 사진 식별자를 주고 화면에는 회원 전용 사진 주소를 전달합니다.
const row = z.looseObject({
  viewers: z
    .array(
      z.object({
        key: z.string(),
        name: z.string(),
        photoId: z.uuid().nullable(),
      })
    )
    .optional(),
})

export async function watchQuote(id: string, tab: string): Promise<QuoteLive> {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("watch_quote", {
    p_id: id,
    p_tab: tab,
  })
  if (error) throw new Error("견적 상태를 확인하지 못했습니다.")
  const { viewers, ...rest } = row.parse(data)
  return quoteLiveSchema.parse({
    ...rest,
    viewers: viewers?.map(({ key, name, photoId }) => ({
      key,
      name,
      photo: photoUrl(photoId),
    })),
  })
}

export async function leaveQuote(tab: string) {
  const client = await createSupabaseClient()
  const { error } = await client.rpc("leave_quote", { p_tab: tab })
  if (error) throw new Error("열람 상태를 정리하지 못했습니다.")
}
