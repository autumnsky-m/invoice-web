import { PageHeader } from "@/components/common/page-header"
import { SidebarTrigger } from "@/components/ui/sidebar"

export function OperatorPageHeader(
  props: React.ComponentProps<typeof PageHeader>
) {
  return (
    <header className="flex min-h-16 items-center gap-3 border-b px-4 py-3 md:min-h-18 md:gap-4 md:px-7">
      <SidebarTrigger
        aria-label="사이드바 열기 또는 닫기"
        className="-ml-2 size-10 text-muted-foreground [&_svg]:size-5! [&_svg]:stroke-[1.7]"
      />
      <span aria-hidden className="h-4 w-px bg-border" />
      <PageHeader className="min-w-0 flex-1 sm:items-center" {...props} />
    </header>
  )
}
