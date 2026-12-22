"use client"

import {
  Building2,
  FolderClosed,
  LogOut,
  Settings,
  SquarePen,
  Trash2,
  Users,
  X,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"

import { LogoMark } from "@/components/common/logo"
import { MemberAvatar } from "@/components/common/member-avatar"
import { NewQuoteButton } from "@/components/layout/new-quote-button"
import { useMemberPreview } from "@/components/providers/member-preview-provider"
import { Button } from "@/components/ui/button"
import { SheetClose } from "@/components/ui/sheet"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { canManageMembers } from "@/lib/members"
import { cn, isActivePath } from "@/lib/utils"

const menuButtonClass =
  "h-11 justify-start gap-3 rounded-[10px] border-0 px-3.5 text-[15px] font-medium tracking-tight text-muted-foreground hover:bg-secondary hover:text-foreground data-active:font-semibold data-active:shadow-xs data-active:ring-1 data-active:ring-border data-active:focus-visible:ring-2 data-active:focus-visible:ring-sidebar-ring data-active:hover:bg-sidebar-accent data-active:hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center [&_svg]:size-[19px] [&_svg]:stroke-[1.7]"

export function AppSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { isMobile, toggleSidebar } = useSidebar()
  const { viewer, members, transfer } = useMemberPreview()
  if (isActivePath(pathname, "/admin")) return null
  const incoming = transfer?.status === "pending" && transfer.toId === viewer.id
  const requests = members.filter(
    (member) => member.status === "pending"
  ).length
  const isNewQuote =
    isActivePath(pathname, "/quotes/new") || pathname.startsWith("/quotes/new~")
  const items = [
    {
      label: "프로젝트",
      icon: FolderClosed,
      active: !isNewQuote && isActivePath(pathname, "/quotes"),
      render: <Link href="/quotes" />,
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
      render: <Link href="/supplier" />,
    },
    {
      label: "휴지통",
      icon: Trash2,
      active: isActivePath(pathname, "/trash"),
      render: <Link href="/trash" />,
    },
  ]

  return (
    <Sidebar collapsible="icon" className="group-data-[side=left]:border-r-0">
      <SidebarHeader className="h-21 shrink-0 flex-row items-center gap-3 overflow-hidden px-6 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
        <LogoMark className="size-9 rounded-[11px] [&_svg]:size-5" />
        <span className="text-[19px] font-bold tracking-[-0.045em] whitespace-nowrap group-data-[collapsible=icon]:sr-only">
          견적 관리
        </span>
        {isMobile && (
          <SheetClose
            aria-label="메뉴 닫기"
            render={
              <Button size="icon-lg" variant="ghost" className="ml-auto" />
            }
          >
            <X className="size-5" />
          </SheetClose>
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
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </nav>
      </SidebarContent>

      <SidebarFooter className="mx-4 border-t px-0 py-4 group-data-[collapsible=icon]:mx-2">
        <SidebarMenu>
          {canManageMembers(viewer) && (
            <SidebarMenuItem>
              <SidebarMenuButton
                render={<Link href="/admin/users" />}
                tooltip="회원 관리"
                className={menuButtonClass}
                onClick={isMobile ? toggleSidebar : undefined}
              >
                <Users aria-hidden />
                <span className="group-data-[collapsible=icon]:sr-only">
                  회원 관리
                </span>
                {incoming && (
                  <span
                    aria-label="대표 관리자 이관 요청 1건"
                    className="ml-auto rounded-md bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground group-data-[collapsible=icon]:sr-only"
                  >
                    이관
                  </span>
                )}
                {requests > 0 && (
                  <span
                    aria-label={`승인 대기 ${requests}명`}
                    className={cn(
                      !incoming && "ml-auto",
                      "rounded-md bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground group-data-[collapsible=icon]:sr-only"
                    )}
                  >
                    {requests}
                  </span>
                )}
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          <SidebarMenuItem>
            <SidebarMenuButton
              render={<Link href="/account/settings" />}
              tooltip="내 계정 설정"
              isActive={isActivePath(pathname, "/account/settings")}
              aria-current={
                pathname === "/account/settings" ? "page" : undefined
              }
              aria-label="내 계정 설정"
              className={menuButtonClass}
              onClick={isMobile ? toggleSidebar : undefined}
            >
              <MemberAvatar
                name={viewer.name}
                photo={viewer.photo}
                className="size-6 text-sm"
              />
              <span className="min-w-0 truncate text-foreground group-data-[collapsible=icon]:sr-only">
                {viewer.name}
              </span>
              <Settings
                aria-hidden
                className="ml-auto group-data-[collapsible=icon]:hidden"
              />
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              type="button"
              tooltip="로그아웃"
              onClick={() => router.push("/login")}
              className={menuButtonClass}
            >
              <LogOut className="size-5" aria-hidden="true" />
              <span className="group-data-[collapsible=icon]:sr-only">
                로그아웃
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
