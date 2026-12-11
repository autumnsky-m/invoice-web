"use client"

import type { Route } from "next"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Fragment } from "react"

import { ThemeToggle } from "@/components/common/theme-toggle"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { routeLabels } from "@/config/nav"

/** 대시보드 상단 바 — 사이드바 토글 · 현재 경로(브레드크럼) · 테마 전환 */
export function AppHeader() {
  const pathname = usePathname()
  // "/dashboard/orders" → ["dashboard", "orders"]
  const segments = pathname.split("/").filter(Boolean)

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 h-4" />
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem className="hidden md:block">
            <BreadcrumbLink render={<Link href="/" />}>홈</BreadcrumbLink>
          </BreadcrumbItem>
          {segments.map((segment, index) => {
            // 현재 주소를 잘라 만든 동적 문자열이라 타입 검사 대상이 아니므로 Route로 지정
            // (중간 경로에 page.tsx가 없으면 해당 브레드크럼 링크는 404가 됩니다)
            const href = `/${segments.slice(0, index + 1).join("/")}` as Route
            const label = routeLabels[segment] ?? decodeURIComponent(segment)
            const isLast = index === segments.length - 1

            return (
              <Fragment key={href}>
                <BreadcrumbSeparator className="hidden md:block" />
                <BreadcrumbItem>
                  {isLast ? (
                    <BreadcrumbPage>{label}</BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink render={<Link href={href} />}>
                      {label}
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </Fragment>
            )
          })}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ml-auto">
        <ThemeToggle />
      </div>
    </header>
  )
}
