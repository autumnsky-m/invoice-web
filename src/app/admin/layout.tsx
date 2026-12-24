import { requireOwner } from "@/lib/auth/session"

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireOwner()
  return children
}
