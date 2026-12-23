import { notFound } from "next/navigation"

import { CustomerQuote } from "@/components/sections/customer-quote/customer-quote"
import { quoteStore } from "@/lib/quote-store/store"

export const dynamic = "force-dynamic"

/** 브라우저 제목과 링크 미리보기는 루트의 사이트명만 사용합니다. */
export default async function CustomerQuotePage({
  params,
}: PageProps<"/q/[token]">) {
  const { token } = await params
  const result = await quoteStore.getCustomerQuote(token)
  if (result.kind === "notFound") notFound()
  if (result.kind === "error") throw new Error("견적서를 불러올 수 없습니다.")

  return <CustomerQuote quote={result.quote} />
}
