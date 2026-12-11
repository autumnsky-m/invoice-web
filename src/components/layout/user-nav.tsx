"use client"

import { ChevronsUpDown, LogOut, Settings } from "lucide-react"
import type { Route } from "next"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarMenuButton, useSidebar } from "@/components/ui/sidebar"

/** 예시 사용자 — 실제 인증 연동 시 세션 정보로 교체하세요. */
const user = {
  name: "홍길동",
  email: "user@example.com",
  avatar: "",
}

/** 사이드바 하단 사용자 메뉴 (설정 / 로그아웃) */
export function UserNav() {
  const router = useRouter()
  const { isMobile, setOpenMobile } = useSidebar()

  /** 페이지 이동 + 모바일 서랍 닫기 (레이아웃이 유지돼 서랍이 열린 채로 남는 것 방지) */
  function navigate(href: Route) {
    setOpenMobile(false)
    router.push(href)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <SidebarMenuButton
            size="lg"
            className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
          />
        }
      >
        <Avatar className="size-8 rounded-lg">
          <AvatarImage src={user.avatar} alt={user.name} />
          <AvatarFallback className="rounded-lg">
            {user.name.slice(0, 1)}
          </AvatarFallback>
        </Avatar>
        <div className="grid flex-1 text-left text-sm leading-tight">
          <span className="truncate font-medium">{user.name}</span>
          <span className="truncate text-xs text-muted-foreground">
            {user.email}
          </span>
        </div>
        <ChevronsUpDown className="ml-auto size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-56"
        side={isMobile ? "bottom" : "right"}
        align="end"
        sideOffset={4}
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>내 계정</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => navigate("/settings")}>
            <Settings />
            설정
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => {
            // TODO: 실제 로그아웃 처리 연결
            toast.success("로그아웃되었습니다.")
            router.push("/login")
          }}
        >
          <LogOut />
          로그아웃
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
