import { toCustomerQuote } from "@/lib/quote/customer"
import { attachmentHeader, pdfFileName, pdfPlanIndex } from "@/lib/quote/files"
import { renderQuotePdf } from "@/lib/quote-pdf/document"
import {
  exportHeaders,
  readQuoteExport,
  unavailable,
} from "@/lib/quote-store/export"
import { logExport } from "@/lib/quote-store/export-limit"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  { params }: RouteContext<"/quotes/[id]/pdf">
) {
  const index = pdfPlanIndex(new URL(request.url).searchParams)
  if (index === null) return unavailable(404)
  const { id } = await params
  const input = await readQuoteExport(request, id, "pdf", index)
  if (input instanceof Response) return input
  const { values, supplier, documentNumber, images } = input

  try {
    const quote = toCustomerQuote(
      values,
      supplier,
      images,
      new Date(),
      documentNumber
    )
    const plan = quote.plans[index]
    const buffer = await renderQuotePdf(quote, plan)
    const name = pdfFileName(
      documentNumber ?? quote.title.trim(),
      quote.plans.length > 1 ? plan.name : undefined
    )
    return new Response(new Uint8Array(buffer), {
      headers: {
        ...exportHeaders,
        "Content-Type": "application/pdf",
        "Content-Disposition": attachmentHeader(name, "quotation.pdf"),
      },
    })
  } catch {
    logExport("pdf", "generate", 503)
    return unavailable(503)
  }
}
