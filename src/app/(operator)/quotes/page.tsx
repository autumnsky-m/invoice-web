import type { Metadata } from "next"
import { requireMember } from "@/lib/auth/session"

import { QuoteList } from "@/components/sections/quote-list/quote-list"
import { quoteStore } from "@/lib/quote-store/store"

export const metadata: Metadata = {
  title: "프로젝트",
}

export default async function QuoteListPage() {
  await requireMember()
  return <QuoteList {...await quoteStore.listProjects()} />
}
