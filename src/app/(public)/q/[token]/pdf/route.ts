import { publicPdfHeaders, unavailable } from "@/lib/public-pdf"
import { attachmentHeader, pdfFileName, pdfPlanIndex } from "@/lib/quote/files"
import { renderQuotePdf } from "@/lib/quote-pdf/document"
import { exportWait, logExport } from "@/lib/quote-store/export-limit"
import { quoteStore } from "@/lib/quote-store/store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(
  request: Request,
  context: RouteContext<"/q/[token]/pdf">
) {
  const { token } = await context.params
  const index = pdfPlanIndex(new URL(request.url).searchParams)
  if (index === null) return unavailable(404)
  const result = await quoteStore.getCustomerQuote(token)
  if (result.kind === "notFound") return unavailable(404)
  if (result.kind === "error") return unavailable(503)
  const { quote } = result
  const plan = quote.plans[index]
  if (!plan) return unavailable(404)
  let stage: "limit" | "generate" = "limit"
  try {
    const wait = await exportWait({ kind: "pdf", token })
    if (wait === -1) return unavailable(404)
    if (wait > 0) {
      logExport("pdf", "limit", 429)
      return unavailable(429, wait)
    }
    stage = "generate"
    const buffer = await renderQuotePdf(quote, plan)
    const name = pdfFileName(
      quote.documentNumber,
      quote.plans.length > 1 ? plan.name : undefined
    )
    return new Response(new Uint8Array(buffer), {
      headers: {
        ...publicPdfHeaders,
        "Content-Type": "application/pdf",
        "Content-Disposition": attachmentHeader(name, "quotation.pdf"),
      },
    })
  } catch {
    logExport("pdf", stage, 503)
    return unavailable(503)
  }
}
