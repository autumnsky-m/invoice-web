import { attachmentHeader, pdfFileName, pdfPlanIndex } from "@/lib/quote/files"
import { renderQuotePdf } from "@/lib/quote-pdf/document"
import { quoteStore } from "@/lib/quote-store/store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "no-referrer",
}

// 실패 응답은 다운로드로 처리되지 않도록 고정 문구만 담은 HTML로 보냅니다.
function unavailable(status: 404 | 503) {
  const missing = status === 404
  const title = missing
    ? "링크가 올바르지 않거나 더 이상 사용할 수 없습니다"
    : "일시적으로 불러오지 못했습니다"
  const description = missing
    ? "받으신 링크가 맞는지 다시 확인해 주세요."
    : "잠시 후 다시 시도해 주세요."
  return new Response(
    `<!doctype html><html lang="ko"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${title}</title><style>
    body{margin:0;padding:20vh 1.5rem 3rem;text-align:center;color:#17243b;font:1rem/1.6 system-ui;word-break:keep-all}
    h1{font-size:1.4rem}p{color:#515d76}a{color:#5146ad}
    </style></head><body><main><h1>${title}</h1><p>${description}</p>
    ${missing ? "" : '<a href="">다시 시도</a>'}
    <p>견적서를 보내 드린 담당자에게 문의해 주세요.</p></main></body></html>`,
    {
      status,
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
    }
  )
}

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
  try {
    const buffer = await renderQuotePdf(quote, plan)
    const name = pdfFileName(
      quote.documentNumber,
      quote.plans.length > 1 ? plan.name : undefined
    )
    return new Response(new Uint8Array(buffer), {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": attachmentHeader(name, "quotation.pdf"),
      },
    })
  } catch {
    console.error("견적서 PDF 생성 실패", token.slice(0, 4))
    return unavailable(503)
  }
}
