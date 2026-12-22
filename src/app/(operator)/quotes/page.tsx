import type { Metadata } from "next"

import { QuoteList } from "@/components/sections/quote-list/quote-list"
import { mockQuotes } from "@/lib/mock/quotes"
import { toQuoteListRow } from "@/lib/quote/list"

export const metadata: Metadata = {
  title: "프로젝트",
}

export default function QuoteListPage() {
  return <QuoteList quotes={mockQuotes.map(toQuoteListRow)} />
}
