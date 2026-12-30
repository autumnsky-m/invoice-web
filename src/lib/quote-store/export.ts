import "server-only"
import { z } from "zod"

import { getViewer } from "@/lib/auth/session"
import { checkForExport } from "@/lib/quote/check"
import { quoteDraftSchema } from "@/lib/quote/draft"
import { supplierSchema } from "@/lib/validations/quote"

import { exportWait, logExport } from "./export-limit"
import { quoteStore } from "./store"

export const exportHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
}
const requestSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("published"),
    revision: z.int().positive().optional(),
  }),
  z.object({
    status: z.literal("draft"),
    values: quoteDraftSchema.shape.values,
    supplier: supplierSchema.optional(),
    supplierRevision: z.int().positive().optional(),
  }),
])

export function unavailable(status: number) {
  return new Response(null, { status, headers: exportHeaders })
}

// 작성 화면의 PDF와 Excel이 같은 확인을 거치고 회원별 한도를 함께 씁니다.
export async function readQuoteExport(
  request: Request,
  id: string,
  kind: "pdf" | "excel",
  planIndex = 0
) {
  const { status } = await getViewer()
  if (status === "unavailable") return unavailable(503)
  if (status !== "approved") return unavailable(403)
  if (!z.uuid().safeParse(id).success) return unavailable(404)
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return unavailable(415)
  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return unavailable(400)

  let stage: "read" | "limit" = "read"
  try {
    const editor = await quoteStore.getEditor(id)
    if (!editor || editor.kind !== "active") return unavailable(404)
    const input = parsed.data
    if (editor.quote.status !== input.status) return unavailable(409)
    // 미리본 것과 다른 발행본이나 로고·도장으로 파일을 만들지 않습니다.
    if (
      input.status === "published" &&
      input.revision !== undefined &&
      input.revision !== editor.quote.revision
    )
      return unavailable(409)
    if (
      input.status === "draft" &&
      input.supplierRevision !== undefined &&
      input.supplierRevision !== editor.supplierRevision
    )
      return unavailable(412)
    // 문서번호와 발행한 본문·공급자 사본은 서버에서만 가져옵니다.
    const values = input.status === "draft" ? input.values : editor.quote
    const supplier =
      input.status === "draft" && input.supplier
        ? input.supplier
        : editor.supplier
    if (!checkForExport(values).ok) return unavailable(400)
    // 만들 수 없는 요청은 한도를 쓰기 전에 거절합니다.
    if (!values.plans[planIndex]) return unavailable(404)
    stage = "limit"
    const wait = await exportWait({ kind: "excel" })
    if (wait > 0) {
      logExport(kind, "limit", 429)
      return new Response(null, {
        status: 429,
        headers: { ...exportHeaders, "Retry-After": String(wait) },
      })
    }
    return {
      values,
      supplier,
      documentNumber: editor.quote.documentNumber,
      images: editor.images,
    }
  } catch {
    logExport(kind, stage, 503)
    return unavailable(503)
  }
}
