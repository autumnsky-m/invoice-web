import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

import { ManageTab } from "@/components/sections/leave-admin/manage-tab"
import { LeaveScreen } from "@/components/sections/leave/leave-screen"
import { LeaveUnavailable } from "@/components/sections/leave/leave-unavailable"
import { requireMember } from "@/lib/auth/session"
import { koreaDate } from "@/lib/format"
import { readLeave, readLeaveManage } from "@/lib/leave-store/read"
import { toMonth } from "@/lib/schedule/month"

export const metadata: Metadata = { title: "연차" }

export default async function LeavePage({ searchParams }: PageProps<"/leave">) {
  const member = await requireMember()
  // 개인 공간에는 연차가 없습니다. 휴가는 일정에 적습니다.
  if (member.company.kind === "personal") notFound()
  const query = await searchParams
  const today = koreaDate(new Date())
  const month = toMonth(query.month, today)
  const thisYear = Number(today.slice(0, 4))
  const year =
    typeof query.year === "string" && /^20\d\d$/.test(query.year)
      ? Number(query.year)
      : thisYear
  const manager = member.role !== "member"
  const [data, managed] = await Promise.all([
    readLeave(month, member.company.name),
    manager
      ? readLeaveManage(year === thisYear ? today : `${year}-01-01`)
      : null,
  ])
  // 입사일 기준은 사람마다 기간이 달라 지금 기간만 봅니다.
  if (managed?.settings.calcMode === "hire_date" && year !== thisYear)
    redirect("/leave?tab=approve")
  return (
    <LeaveScreen
      month={month}
      year={year}
      today={today}
      data={data}
      // undefined는 일반 회원, null은 대표·관리자인데 읽지 못한 상태입니다.
      manage={
        !manager
          ? undefined
          : managed && {
              count: managed.pending.length,
              content: (
                <ManageTab
                  data={managed}
                  year={year}
                  today={today}
                  viewerId={member.id}
                  isOwner={member.role === "owner"}
                />
              ),
            }
      }
      notice="연차를 새로 불러오지 못했습니다. 아래는 마지막으로 확인한 내용입니다."
      fallback={<LeaveUnavailable />}
      initialTab={
        query.tab === "team" || query.tab === "approve" ? query.tab : "me"
      }
    />
  )
}
