import { MemberDirectory } from "@/components/sections/members/member-directory"
import { requirePreviewOwner } from "@/lib/mock/preview-access"

export const metadata = { title: "회원 관리" }
export default async function UsersPage({
  searchParams,
}: PageProps<"/admin/users">) {
  await requirePreviewOwner()
  const { status } = await searchParams
  const filter =
    status === "pending" ||
    status === "approved" ||
    status === "suspended" ||
    status === "rejected" ||
    status === "withdrawn"
      ? status
      : "all"
  return <MemberDirectory key={filter} initialStatus={filter} />
}
