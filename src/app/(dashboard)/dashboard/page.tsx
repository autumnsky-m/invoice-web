import type { Metadata } from "next"
import Link from "next/link"

import { PageHeader } from "@/components/common/page-header"
import { OrdersDataTable } from "@/components/sections/dashboard/data-table"
import { StatsCards } from "@/components/sections/dashboard/stats-cards"
import { buttonVariants } from "@/components/ui/button"
import { orders, stats } from "@/lib/mock/dashboard"

export const metadata: Metadata = {
  title: "대시보드",
}

/** 대시보드 "/dashboard" — 지표 카드 + 주문 테이블 */
export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="대시보드"
        description="서비스 현황을 한눈에 확인하세요."
        actions={
          <Link
            href="/settings"
            className={buttonVariants({ variant: "outline" })}
          >
            설정
          </Link>
        }
      />
      <StatsCards stats={stats} />
      <OrdersDataTable data={orders} />
    </>
  )
}
