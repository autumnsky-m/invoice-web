import { z } from "zod"

import { quoteStatusSchema, type QuoteStatus } from "@/lib/validations/quote"

const changedBy = z.object({ name: z.string(), isSelf: z.boolean() }).nullable()
const viewer = z.object({
  key: z.string(),
  name: z.string(),
  photo: z.string().nullable(),
})

// 열어 둔 작성 화면이 주기적으로 받는 서버의 현재 상태입니다.
export const quoteLiveSchema = z.discriminatedUnion("state", [
  z.object({
    state: z.literal("active"),
    revision: z.int().positive(),
    status: quoteStatusSchema,
    changedBy,
    viewers: z.array(viewer),
  }),
  z.object({ state: z.literal("trash"), changedBy }),
  z.object({ state: z.literal("gone") }),
])

export type QuoteLive = z.infer<typeof quoteLiveSchema>
export type QuoteViewer = z.infer<typeof viewer>

export type RemoteChange = {
  kind: "saved" | "published" | "unpublished" | "trash" | "restored" | "gone"
  by: string | null
  isSelf: boolean
  revision: number | null
  status: QuoteStatus | null
}

/**
 * 화면이 읽어 둔 버전, 또는 직전에 알린 상태 이후의 새 변경만 돌려줍니다.
 * 새로 알릴 것이 없으면 null입니다.
 */
export function remoteChange(
  live: QuoteLive,
  base: { revision: number; status: QuoteStatus },
  previous: RemoteChange | null = null
): RemoteChange | null {
  const changedBy = live.state === "gone" ? null : live.changedBy
  const author = {
    by: changedBy?.name ?? null,
    isSelf: changedBy?.isSelf ?? false,
  }
  if (live.state !== "active")
    return previous?.kind === live.state
      ? null
      : { kind: live.state, ...author, revision: null, status: null }
  if (live.revision <= Math.max(base.revision, previous?.revision ?? 0))
    return null
  const before = previous?.status ?? base.status
  const kind =
    previous?.kind === "trash"
      ? "restored"
      : live.status === before
        ? "saved"
        : live.status === "published"
          ? "published"
          : "unpublished"
  return { kind, ...author, revision: live.revision, status: live.status }
}

const actions = {
  saved: "이 견적을 저장했습니다.",
  published: "이 견적을 발행했습니다.",
  unpublished: "발행을 취소했습니다.",
  trash: "이 견적을 휴지통으로 옮겼습니다.",
  restored: "이 견적을 휴지통에서 복원했습니다.",
}

export function remoteChangeMessage({ kind, by, isSelf }: RemoteChange) {
  if (kind === "gone") return "이 견적이 영구 삭제되었습니다."
  const who = isSelf ? "다른 화면에서" : by ? `${by}님이` : "다른 회원이"
  return `${who} ${actions[kind]}`
}
