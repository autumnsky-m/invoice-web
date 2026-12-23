import { cookies } from "next/headers"
import type { CSSProperties } from "react"

import { AppSidebar } from "@/components/layout/app-sidebar"
import { MemberPreviewProvider } from "@/components/providers/member-preview-provider"
import { QuotePreviewProvider } from "@/components/providers/quote-preview-provider"
import { SupplierProvider } from "@/components/providers/supplier-provider"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { getPreviewState, personalPreview } from "@/lib/mock/preview-access"

export default async function OperatorLayout({ children }: LayoutProps<"/">) {
  const { viewer, directory } = await getPreviewState()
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
      <MemberPreviewProvider
        key={viewer.id}
        viewerId={viewer.id}
        {...personalPreview(viewer, directory)}
      >
        <QuotePreviewProvider>
          <AppSidebar />
          <SidebarInset className="min-w-0 bg-card md:my-2.5 md:mr-2.5 md:rounded-2xl md:border md:shadow-xs">
            <SupplierProvider>{children}</SupplierProvider>
          </SidebarInset>
        </QuotePreviewProvider>
      </MemberPreviewProvider>
    </SidebarProvider>
  )
}
