import { AdminOverview } from "@/components/sections/members/admin-overview"
import { AdminWorkspace } from "./workspace"

export const metadata = { title: "관리 현황" }
export default async function AdminPage() {
  return (
    <AdminWorkspace>
      <AdminOverview />
    </AdminWorkspace>
  )
}
