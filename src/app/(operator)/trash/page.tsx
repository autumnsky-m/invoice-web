import type { Metadata } from "next"

import { TrashList } from "@/components/sections/trash/trash-list"
import { mockQuotes } from "@/lib/mock/quotes"
import { toQuoteListRow } from "@/lib/quote/list"

export const metadata: Metadata = {
  title: "휴지통",
}

export default function TrashPage() {
  return <TrashList quotes={mockQuotes.map(toQuoteListRow)} />
}
