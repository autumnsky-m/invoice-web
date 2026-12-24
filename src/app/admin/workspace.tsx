import type { ReactNode } from "react"

import { AdminShell } from "@/components/layout/admin-shell"
import { AdminProvider } from "@/components/providers/admin-provider"
import { getAdminDirectory } from "@/lib/auth/admin-directory"

// 공유 레이아웃이 유지되는 이동에서도 페이지마다 현재 권한과 회원 자료를 읽습니다.
export async function AdminWorkspace({ children }: { children: ReactNode }) {
  const data = await getAdminDirectory()
  return (
    <AdminProvider data={data}>
      <AdminShell>{children}</AdminShell>
    </AdminProvider>
  )
}
