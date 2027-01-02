import { PageHeader } from "@/components/common/page-header"
import { NotificationBell } from "@/components/layout/notification-bell"
import { SidebarTrigger } from "@/components/ui/sidebar"

export function MobileMenuButton() {
  return (
    <div className="flex shrink-0 items-center gap-3 md:hidden">
      <SidebarTrigger
        aria-label="메뉴 열기"
        className="-ml-2 size-10 text-muted-foreground [&_svg]:size-5! [&_svg]:stroke-[1.7]"
      />
      <span aria-hidden className="h-4 w-px bg-border max-[435px]:hidden" />
    </div>
  )
}

export function OperatorPageHeader(
  props: React.ComponentProps<typeof PageHeader>
) {
  return (
    <header className="flex min-h-16 items-center gap-3 border-b px-4 py-3 max-[435px]:gap-1.5 max-[435px]:px-3 md:min-h-18 md:gap-4 md:px-7">
      <MobileMenuButton />
      <PageHeader className="min-w-0 flex-1 sm:items-center" {...props} />
      <NotificationBell />
    </header>
  )
}
