import { AdminHistory } from "@/components/sections/members/admin-history"
import { requirePreviewOwner } from "@/lib/mock/preview-access"

export const metadata = { title: "처리 이력" }
export default async function HistoryPage() {
  await requirePreviewOwner()
  return <AdminHistory />
}
