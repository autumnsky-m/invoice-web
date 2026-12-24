import { cookies } from "next/headers"
import type { CSSProperties } from "react"

import { AppSidebar } from "@/components/layout/app-sidebar"
import { SessionGuard } from "@/components/sections/auth/logout"
import { QuotePreviewProvider } from "@/components/providers/quote-preview-provider"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { requireMember } from "@/lib/auth/session"

export default async function OperatorLayout({ children }: LayoutProps<"/">) {
  const viewer = await requireMember()
  const cookieStore = await cookies()
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false"

  return (
    <SidebarProvider
      defaultOpen={defaultOpen}
      style={
        {
          "--sidebar-width": "14rem",
          "--sidebar-width-icon": "4rem",
        } as CSSProperties
      }
    >
      <SessionGuard />
      <QuotePreviewProvider key={viewer.id}>
        <AppSidebar name={viewer.name} photo={viewer.photo} />
        <SidebarInset className="min-w-0 bg-card md:my-2.5 md:mr-2.5 md:rounded-2xl md:border md:shadow-xs">
          {children}
        </SidebarInset>
      </QuotePreviewProvider>
    </SidebarProvider>
  )
}
