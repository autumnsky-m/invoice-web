import { MemberDirectory } from "@/components/sections/members/member-directory"
import { AdminWorkspace } from "../workspace"

export const metadata = { title: "회원 관리" }
export default async function UsersPage({
  searchParams,
}: PageProps<"/admin/users">) {
  const { status } = await searchParams
  const filter =
    status === "pending" ||
    status === "approved" ||
    status === "suspended" ||
    status === "rejected" ||
    status === "withdrawn"
      ? status
      : "all"
  return (
    <AdminWorkspace>
      <MemberDirectory key={filter} initialStatus={filter} />
    </AdminWorkspace>
  )
}
