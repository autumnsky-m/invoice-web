import { z } from "zod"

import { getViewer } from "@/lib/auth/session"
import { leaveQuote, watchQuote } from "@/lib/quote-store/presence"

// 서버 액션은 한 번에 하나씩 처리되어 저장을 늦출 수 있으므로 주기 확인은 별도 경로로 받습니다.
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
}
const requestSchema = z.strictObject({
  tab: z.uuid(),
  leave: z.literal(true).optional(),
})

function empty(status: number) {
  return new Response(null, { status, headers })
}

export async function POST(
  request: Request,
  { params }: RouteContext<"/quotes/[id]/presence">
) {
  const { id } = await params
  const { status } = await getViewer()
  if (status === "unavailable") return empty(503)
  if (status !== "approved") return empty(403)
  if (!z.uuid().safeParse(id).success) return empty(404)
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return empty(415)
  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return empty(400)

  try {
    if (parsed.data.leave) {
      await leaveQuote(parsed.data.tab)
      return empty(204)
    }
    return Response.json(await watchQuote(id, parsed.data.tab), { headers })
  } catch {
    return empty(503)
  }
}
