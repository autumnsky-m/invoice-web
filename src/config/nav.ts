import { LayoutDashboard, type LucideIcon, Settings } from "lucide-react"
import type { Route } from "next"

/**
 * 대시보드 사이드바 메뉴 설정
 * 메뉴를 추가하려면 해당 그룹의 items 배열에 항목을 추가하세요.
 * 예) { title: "주문", href: "/orders", icon: ShoppingCart, badge: "12" }
 *     → 먼저 src/app/(dashboard)/orders/page.tsx 페이지를 만들고,
 *       브레드크럼 이름은 아래 routeLabels에 추가합니다.
 */

export type SidebarNavItem = {
  title: string
  /** 앱 내부 주소 — 존재하지 않는 페이지면 타입 오류 (typedRoutes) */
  href: Route
  icon: LucideIcon
  /** 메뉴 오른쪽에 표시할 배지 (예: 새 알림 수) */
  badge?: string
}

export type SidebarNavGroup = {
  label: string
  items: SidebarNavItem[]
}

export const sidebarNav: SidebarNavGroup[] = [
  {
    label: "메인",
    items: [{ title: "대시보드", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    label: "계정",
    items: [{ title: "설정", href: "/settings", icon: Settings }],
  },
]

/** 브레드크럼에 표시할 경로별 이름 */
export const routeLabels: Record<string, string> = {
  dashboard: "대시보드",
  settings: "설정",
}
