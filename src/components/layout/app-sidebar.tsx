"use client"

import {
  Building2,
  Check,
  FolderClosed,
  LogOut,
  Settings,
  SquarePen,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { LinkPending } from "@/components/common/link-pending"
import { LogoMark } from "@/components/common/logo"
import { MemberAvatar } from "@/components/common/member-avatar"
import { NewQuoteButton } from "@/components/layout/new-quote-button"
import { useLogout } from "@/components/sections/auth/logout"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SheetClose } from "@/components/ui/sheet"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { guardNavigation } from "@/hooks/use-unsaved-guard"
import { cn, isActivePath } from "@/lib/utils"

const menuButtonClass =
  "h-11 justify-start gap-3 rounded-[10px] border-0 px-3.5 text-[15px] font-medium tracking-tight text-muted-foreground hover:bg-secondary hover:text-foreground data-active:font-semibold data-active:shadow-xs data-active:ring-1 data-active:ring-border data-active:focus-visible:ring-2 data-active:focus-visible:ring-sidebar-ring data-active:hover:bg-sidebar-accent data-active:hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center [&_svg]:size-[19px] [&_svg]:stroke-[1.7]"

const accountLinks = [
  { label: "내 계정", href: "/account/settings", icon: UserRound },
  { label: "팀원 목록", href: "/account/team", icon: Users },
] as const

function AccountMenu({ name, photo }: { name: string; photo: string | null }) {
  const pathname = usePathname()
  const { isMobile, setOpenMobile } = useSidebar()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <SidebarMenuButton
            type="button"
            tooltip="내 계정 및 팀원 목록"
            aria-label="내 계정 및 팀원 목록"
            isActive={accountLinks.some(({ href }) =>
              isActivePath(pathname, href)
            )}
            className={cn(
              menuButtonClass,
              "aria-expanded:bg-sidebar-accent aria-expanded:text-sidebar-accent-foreground"
            )}
          />
        }
      >
        <MemberAvatar name={name} photo={photo} className="size-6 text-sm" />
        <span className="min-w-0 truncate text-foreground group-data-[collapsible=icon]:sr-only">
          {name}
        </span>
        <Settings
          aria-hidden
          className="ml-auto group-data-[collapsible=icon]:hidden"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        sideOffset={8}
        align="start"
        className="min-w-48 rounded-xl p-1.5 shadow-lg"
      >
        {accountLinks.map(({ href, label, icon: Icon }) => {
          const active = isActivePath(pathname, href)
          return (
            <DropdownMenuItem
              key={href}
              render={
                <Link
                  href={href}
                  prefetch={false}
                  onNavigate={guardNavigation}
                />
              }
              aria-current={pathname === href ? "page" : undefined}
              className={cn(
                "min-h-11 cursor-pointer gap-2.5 rounded-lg px-3 text-sm font-medium",
                active && "text-primary"
              )}
              onClick={() => {
                if (isMobile) setOpenMobile(false)
              }}
            >
              <Icon aria-hidden className="size-[18px]" />
              {label}
              {active && <Check aria-hidden className="ml-auto size-4" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AppSidebar({
  name,
  photo,
}: {
  name: string
  photo: string | null
}) {
  const pathname = usePathname()
  const { logout, pending, failed } = useLogout()
  const { isMobile, open, toggleSidebar } = useSidebar()
  const toggleLabel = open ? "사이드바 접기" : "사이드바 펼치기"
  const { newDraft } = useQuotePreviews()
  const isNewQuote = newDraft !== null && pathname === `/quotes/${newDraft.id}`
  const items = [
    {
      label: "프로젝트",
      icon: FolderClosed,
      active: !isNewQuote && isActivePath(pathname, "/quotes"),
      render: <Link href="/quotes" onNavigate={guardNavigation} />,
    },
    {
      label: "새 견적",
      icon: SquarePen,
      active: isNewQuote,
      render: <NewQuoteButton variant="ghost" />,
    },
    {
      label: "공급자 정보",
      icon: Building2,
      active: isActivePath(pathname, "/supplier"),
      render: <Link href="/supplier" onNavigate={guardNavigation} />,
    },
    {
      label: "휴지통",
      icon: Trash2,
      active: isActivePath(pathname, "/trash"),
      render: <Link href="/trash" onNavigate={guardNavigation} />,
    },
  ]

  return (
    <Sidebar collapsible="icon" className="group-data-[side=left]:border-r-0">
      <SidebarHeader className="h-21 shrink-0 flex-row items-center gap-2.5 overflow-hidden pr-4 pl-6 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
        <LogoMark className="size-9 rounded-[11px] group-data-[collapsible=icon]:hidden [&_svg]:size-5" />
        <span className="text-[19px] font-bold tracking-[-0.045em] whitespace-nowrap group-data-[collapsible=icon]:sr-only">
          견적 관리
        </span>
        {isMobile ? (
          <SheetClose
            aria-label="메뉴 닫기"
            render={
              <Button size="icon-lg" variant="ghost" className="ml-auto" />
            }
          >
            <X className="size-5" />
          </SheetClose>
        ) : (
          <Tooltip>
            <TooltipTrigger
              render={
                <SidebarTrigger
                  aria-label={toggleLabel}
                  className="ml-auto size-10 shrink-0 text-muted-foreground group-data-[collapsible=icon]:ml-0 hover:bg-secondary hover:text-foreground aria-expanded:bg-transparent aria-expanded:text-muted-foreground aria-expanded:hover:bg-secondary aria-expanded:hover:text-foreground [&_svg]:size-5! [&_svg]:stroke-[1.7]"
                />
              }
            />
            <TooltipContent side={open ? "bottom" : "right"}>
              {toggleLabel}
            </TooltipContent>
          </Tooltip>
        )}
      </SidebarHeader>

      <SidebarContent className="p-4 group-data-[collapsible=icon]:px-2">
        <nav aria-label="견적 관리">
          <SidebarMenu className="gap-1.5">
            {items.map(({ label, icon: Icon, active, render }) => (
              <SidebarMenuItem key={label}>
                <SidebarMenuButton
                  render={render}
                  isActive={active}
                  aria-current={active ? "page" : undefined}
                  tooltip={label}
                  className={menuButtonClass}
                  onClick={isMobile ? toggleSidebar : undefined}
                >
                  <Icon className="size-5" aria-hidden="true" />
                  <span className="group-data-[collapsible=icon]:sr-only">
                    {label}
                  </span>
                  <LinkPending className="ml-auto group-data-[collapsible=icon]:hidden" />
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </nav>
      </SidebarContent>

      <SidebarFooter className="mx-4 border-t px-0 py-4 group-data-[collapsible=icon]:mx-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <AccountMenu name={name} photo={photo} />
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              type="button"
              tooltip="로그아웃"
              onClick={logout}
              disabled={pending}
              className={menuButtonClass}
            >
              <LogOut className="size-5" aria-hidden="true" />
              <span className="group-data-[collapsible=icon]:sr-only">
                {pending ? "로그아웃 중…" : "로그아웃"}
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {failed && (
          <p role="alert" className="text-xs text-destructive">
            로그아웃하지 못했습니다. 다시 시도해 주세요.
          </p>
        )}
      </SidebarFooter>
    </Sidebar>
  )
}
