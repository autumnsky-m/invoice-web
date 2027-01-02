"use client"

import {
  ArrowLeft,
  CalendarDays,
  History,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Users,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"

import { MemberAvatar } from "@/components/common/member-avatar"
import { useAdminDirectory } from "@/components/providers/admin-provider"
import { useLogout, SessionGuard } from "@/components/sections/auth/logout"
import { guardNavigation } from "@/hooks/use-unsaved-guard"
import { canManageMembers } from "@/lib/members"
import { cn } from "@/lib/utils"

const menus = [
  { href: "/admin", label: "관리 현황", icon: LayoutDashboard },
  { href: "/admin/users", label: "회원 관리", icon: Users },
  { href: "/admin/roles", label: "권한 관리", icon: ShieldCheck },
  { href: "/admin/leave", label: "연차 관리", icon: CalendarDays },
  { href: "/admin/history", label: "처리 이력", icon: History },
] as const

export function AdminShell({ children }: { children: ReactNode }) {
  const path = usePathname()
  const { logout, pending: loggingOut, failed } = useLogout()
  const { viewer, members } = useAdminDirectory()
  if (!canManageMembers(viewer)) return null
  const pending = members.filter((m) => m.status === "pending").length
  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <SessionGuard />
      {failed && (
        <p role="alert" className="text-center text-sm text-destructive">
          로그아웃하지 못했습니다. 다시 시도해 주세요.
        </p>
      )}
      <header className="flex flex-col border-b bg-card lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-2 px-4 py-4 lg:px-6 lg:py-7">
          <div className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <ShieldCheck className="size-[21px]" aria-hidden />
            </span>
            관리자 센터
          </div>
          <div className="flex gap-1 lg:hidden">
            <Link
              href="/quotes"
              aria-label="업무 화면으로"
              className="grid size-10 place-items-center rounded-xl hover:bg-accent"
            >
              <ArrowLeft className="size-5" />
            </Link>
            <button
              type="button"
              onClick={logout}
              disabled={loggingOut}
              aria-label="로그아웃"
              className="grid size-10 place-items-center rounded-xl hover:bg-accent"
            >
              <LogOut className="size-5" />
            </button>
          </div>
        </div>
        <nav
          aria-label="관리자 메뉴"
          className="grid grid-cols-5 gap-1 px-2 pb-2 lg:grid-cols-1 lg:gap-1.5 lg:px-4 lg:pt-3"
        >
          {menus.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onNavigate={guardNavigation}
              aria-current={path === href ? "page" : undefined}
              className={cn(
                "flex min-h-11 flex-col items-center justify-center gap-1.5 rounded-[10px] py-2.5 text-xs font-medium whitespace-nowrap sm:flex-row sm:text-sm lg:justify-start lg:gap-3 lg:px-3.5 lg:py-3 lg:text-[15px]",
                path === href
                  ? "bg-accent font-semibold text-primary"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              <Icon aria-hidden className="size-[18px]" />
              {label}
              {href === "/admin/users" && pending > 0 && (
                <span
                  className="ml-auto hidden rounded-md bg-accent px-2 py-0.5 text-xs font-semibold text-primary lg:inline"
                  aria-label={`승인 대기 ${pending}명`}
                >
                  {pending}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="mt-auto hidden px-4 pb-5 lg:block">
          <Link
            href="/quotes"
            className="flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-secondary"
          >
            <ArrowLeft aria-hidden className="size-4" />
            업무 화면으로
          </Link>
          <div className="mt-3 flex items-center gap-2.5 border-t px-2 pt-5">
            <MemberAvatar
              name={viewer.name}
              photo={viewer.photo}
              className="size-9"
            />
            <div className="grid min-w-0 flex-1 gap-0.5">
              <span className="truncate text-sm font-semibold">
                {viewer.name}
              </span>
              <span className="text-xs text-muted-foreground">대표 관리자</span>
            </div>
            <button
              type="button"
              onClick={logout}
              disabled={loggingOut}
              aria-label="로그아웃"
              className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-secondary"
            >
              <LogOut aria-hidden className="size-[17px]" />
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl min-w-0 px-4 py-6 sm:p-7 lg:p-9 xl:p-11">
        {children}
        <div className="mt-7 flex justify-center">
          <Link
            href="/account/mfa"
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-primary"
          >
            <ShieldCheck className="size-4" aria-hidden />
            Google OTP 관리
          </Link>
        </div>
      </main>
    </div>
  )
}
