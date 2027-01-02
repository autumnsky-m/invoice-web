"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { getViewer } from "@/lib/auth/session"
import { eventBody, saveResponse } from "@/lib/schedule/rpc"
import type { SaveEventResult } from "@/lib/schedule/types"
import { createSupabaseClient } from "@/lib/supabase/server"
import { eventSchema } from "@/lib/validations/schedule"

const invalid = { ok: false, reason: "invalid" } as const
const failed = { ok: false, reason: "failed" } as const
const version = z.int().nonnegative()

// 저장·삭제 함수를 부릅니다. 결과와 상관없이 화면을 다시 읽어
// 남이 고친 내용이 바로 보이게 합니다.
// 로그인 화면으로 보내면 입력이 사라지므로, 확인하지 못하면 실패로 알립니다.
// 회원 권한은 DB 함수가 다시 확인합니다.
async function write(
  call: (
    client: Awaited<ReturnType<typeof createSupabaseClient>>
  ) => PromiseLike<{ data: unknown; error: unknown }>
): Promise<SaveEventResult> {
  if ((await getViewer()).status !== "approved") return failed
  const client = await createSupabaseClient()
  try {
    const { data, error } = await call(client)
    if (error) throw new Error("일정 저장 실패")
    return saveResponse.parse(data)
  } catch {
    console.error("일정을 저장하지 못했습니다.")
    return failed
  } finally {
    revalidatePath("/schedule")
  }
}

export async function saveEvent(
  id: string,
  input: unknown,
  revision: number
): Promise<SaveEventResult> {
  const value = eventSchema.safeParse(input)
  if (!z.guid().safeParse(id).success || !version.safeParse(revision).success)
    return invalid
  if (!value.success) return invalid
  return write((client) =>
    client.rpc("save_event", {
      p_id: id,
      p_body: eventBody(value.data),
      p_revision: revision,
    })
  )
}

export async function deleteEvent(
  id: string,
  revision: number
): Promise<SaveEventResult> {
  if (!z.guid().safeParse(id).success || !version.safeParse(revision).success)
    return invalid
  return write((client) =>
    client.rpc("delete_event", { p_id: id, p_revision: revision })
  )
}
