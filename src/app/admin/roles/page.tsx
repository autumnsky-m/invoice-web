import { AdminCloseSpace } from "@/components/sections/members/admin-close-space"
import { MemberDirectory } from "@/components/sections/members/member-directory"
import { requireOwner } from "@/lib/auth/session"
import { AdminWorkspace } from "../workspace"

export const metadata = { title: "권한 관리" }
export default async function RolesPage({
  searchParams,
}: PageProps<"/admin/roles">) {
  const { company } = await requireOwner()
  const adminsOnly = (await searchParams).group === "admins"
  return (
    <AdminWorkspace>
      <MemberDirectory
        key={adminsOnly ? "admins" : "all"}
        rolesOnly
        adminsOnly={adminsOnly}
      />
      <AdminCloseSpace name={company.name} />
    </AdminWorkspace>
  )
}
