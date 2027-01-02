import { InviteSection } from "@/components/sections/members/invite-section"
import { MemberDirectory } from "@/components/sections/members/member-directory"
import { getInvite } from "@/lib/auth/session"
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
  const invite = await getInvite()
  return (
    <AdminWorkspace>
      <MemberDirectory key={filter} initialStatus={filter}>
        <InviteSection invite={invite} />
      </MemberDirectory>
    </AdminWorkspace>
  )
}
