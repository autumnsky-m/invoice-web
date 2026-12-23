import { MemberDirectory } from "@/components/sections/members/member-directory"
import { requirePreviewOwner } from "@/lib/mock/preview-access"

export const metadata = { title: "권한 관리" }
export default async function RolesPage({
  searchParams,
}: PageProps<"/admin/roles">) {
  await requirePreviewOwner()
  const adminsOnly = (await searchParams).group === "admins"
  return (
    <MemberDirectory
      key={adminsOnly ? "admins" : "all"}
      rolesOnly
      adminsOnly={adminsOnly}
    />
  )
}
