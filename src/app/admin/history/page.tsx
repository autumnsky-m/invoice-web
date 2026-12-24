import { AdminHistory } from "@/components/sections/members/admin-history"
import { AdminWorkspace } from "../workspace"

export const metadata = { title: "처리 이력" }
export default async function HistoryPage() {
  return (
    <AdminWorkspace>
      <AdminHistory />
    </AdminWorkspace>
  )
}
