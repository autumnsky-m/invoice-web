import { attachmentHeader, excelFileName } from "@/lib/quote/files"
import { renderQuoteExcel } from "@/lib/quote-excel/workbook"
import {
  exportHeaders,
  readQuoteExport,
  unavailable,
} from "@/lib/quote-store/export"
import { logExport } from "@/lib/quote-store/export-limit"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  { params }: RouteContext<"/quotes/[id]/excel">
) {
  const { id } = await params
  const input = await readQuoteExport(request, id, "excel")
  if (input instanceof Response) return input
  const { values, supplier, documentNumber, images } = input

  try {
    const buffer = await renderQuoteExcel(
      values,
      supplier,
      documentNumber,
      images
    )
    return new Response(new Uint8Array(buffer), {
      headers: {
        ...exportHeaders,
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": attachmentHeader(
          excelFileName(values.title),
          "quotation.xlsx"
        ),
      },
    })
  } catch {
    logExport("excel", "generate", 503)
    return unavailable(503)
  }
}
