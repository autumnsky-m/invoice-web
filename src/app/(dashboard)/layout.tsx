import { cookies } from "next/headers"

import { AppHeader } from "@/components/layout/app-header"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

/**
 * 대시보드(관리) 페이지 레이아웃 — 사이드바 + 상단 바 + 본문
 * 사이드바 열림/접힘 상태는 shadcn sidebar가 `sidebar_state` 쿠키에 저장하므로,
 * 서버에서 읽어 새로고침해도 깜빡임 없이 유지합니다.
 */
export default async function DashboardLayout({ children }: LayoutProps<"/">) {
  const cookieStore = await cookies()
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false"

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar />
      <SidebarInset>
        <AppHeader />
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
