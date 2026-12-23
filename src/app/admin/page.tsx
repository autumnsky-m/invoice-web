import { AdminOverview } from "@/components/sections/members/admin-overview"
import { requirePreviewOwner } from "@/lib/mock/preview-access"

export const metadata = { title: "관리 현황" }
export default async function AdminPage() {
  await requirePreviewOwner()
  return <AdminOverview />
}
