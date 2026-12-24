import { z } from "zod"

import { getViewer } from "@/lib/auth/session"
import { checkForExport } from "@/lib/quote/check"
import { quoteDraftSchema } from "@/lib/quote/draft"
import { attachmentHeader, excelFileName } from "@/lib/quote/files"
import { renderQuoteExcel } from "@/lib/quote-excel/workbook"
import { exportWait, logExport } from "@/lib/quote-store/export-limit"
import { quoteStore } from "@/lib/quote-store/store"
import { supplierSchema } from "@/lib/validations/quote"

export const runtime = "nodejs"

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
}
const requestSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("published") }),
  z.object({
    status: z.literal("draft"),
    values: quoteDraftSchema.shape.values,
    supplier: supplierSchema.optional(),
  }),
])

function unavailable(status: number) {
  return new Response(null, { status, headers })
}

export async function POST(
  request: Request,
  { params }: RouteContext<"/quotes/[id]/excel">
) {
  const { id } = await params
  const { status } = await getViewer()
  if (status === "unavailable") return unavailable(503)
  if (status !== "approved") return unavailable(403)
  if (!z.uuid().safeParse(id).success) return unavailable(404)
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return unavailable(415)
  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return unavailable(400)

  let stage: "read" | "limit" | "generate" = "read"
  try {
    const editor = await quoteStore.getEditor(id)
    if (!editor || editor.kind !== "active") return unavailable(404)
    const input = parsed.data
    if (editor.quote.status !== input.status) return unavailable(409)
    // 문서번호와 발행한 본문·공급자 사본은 서버에서만 가져옵니다.
    const values = input.status === "draft" ? input.values : editor.quote
    const supplier =
      input.status === "draft" && input.supplier
        ? input.supplier
        : editor.supplier
    if (!checkForExport(values).ok) return unavailable(400)
    stage = "limit"
    const wait = await exportWait({ kind: "excel" })
    if (wait > 0) {
      logExport("excel", "limit", 429)
      return new Response(null, {
        status: 429,
        headers: { ...headers, "Retry-After": String(wait) },
      })
    }
    stage = "generate"
    const buffer = await renderQuoteExcel(
      values,
      supplier,
      editor.quote.documentNumber,
      editor.images
    )
    return new Response(new Uint8Array(buffer), {
      headers: {
        ...headers,
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": attachmentHeader(
          excelFileName(values.title),
          "quotation.xlsx"
        ),
      },
    })
  } catch {
    logExport("excel", stage, 503)
    return unavailable(503)
  }
}
