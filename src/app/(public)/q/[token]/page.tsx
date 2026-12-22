import { notFound } from "next/navigation"

import { CustomerQuote } from "@/components/sections/customer-quote/customer-quote"
import { getMockCustomerQuote } from "@/lib/mock/customer-quotes"

/** 브라우저 제목과 링크 미리보기는 루트의 사이트명만 사용합니다. */
export default async function CustomerQuotePage({
  params,
}: PageProps<"/q/[token]">) {
  const { token } = await params
  const quote = getMockCustomerQuote(token)
  if (!quote) notFound()

  return <CustomerQuote quote={quote} />
}
