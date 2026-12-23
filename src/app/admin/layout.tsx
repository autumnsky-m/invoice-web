import { AdminShell } from "@/components/layout/admin-shell"
import { MemberPreviewProvider } from "@/components/providers/member-preview-provider"
import { requirePreviewOwner } from "@/lib/mock/preview-access"

export const dynamic = "force-dynamic"

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const { viewer, directory, now } = await requirePreviewOwner()
  return (
    <MemberPreviewProvider
      viewerId={viewer.id}
      initialTime={now}
      initial={directory}
    >
      <AdminShell>{children}</AdminShell>
    </MemberPreviewProvider>
  )
}
