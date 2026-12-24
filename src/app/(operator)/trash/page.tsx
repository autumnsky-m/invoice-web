import type { Metadata } from "next"
import { requireMember } from "@/lib/auth/session"

import { TrashList } from "@/components/sections/trash/trash-list"
import { quoteStore } from "@/lib/quote-store/store"

export const metadata: Metadata = {
  title: "휴지통",
}

export default async function TrashPage() {
  await requireMember()
  return <TrashList {...await quoteStore.listTrash()} />
}
