import { MemberDirectory } from "@/components/sections/members/member-directory"
import { AdminWorkspace } from "../workspace"

export const metadata = { title: "권한 관리" }
export default async function RolesPage({
  searchParams,
}: PageProps<"/admin/roles">) {
  const adminsOnly = (await searchParams).group === "admins"
  return (
    <AdminWorkspace>
      <MemberDirectory
        key={adminsOnly ? "admins" : "all"}
        rolesOnly
        adminsOnly={adminsOnly}
      />
    </AdminWorkspace>
  )
}
