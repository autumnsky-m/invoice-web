import { redirect } from "next/navigation"

import { EmployeesSection } from "@/components/sections/leave-admin/employees-section"
import { FormerSection } from "@/components/sections/leave-admin/former-section"
import { HolidaysSection } from "@/components/sections/leave-admin/holidays-section"
import { LeaveSettingsSection } from "@/components/sections/leave-admin/settings-section"
import { koreaDate } from "@/lib/format"
import { readLeaveAdmin } from "@/lib/leave-store/read"

import { AdminWorkspace } from "../workspace"

export const metadata = { title: "연차 관리" }
export default async function LeavePage({
  searchParams,
}: PageProps<"/admin/leave">) {
  const { year: requested } = await searchParams
  const today = koreaDate(new Date())
  const thisYear = Number(today.slice(0, 4))
  const year =
    typeof requested === "string" && /^20\d\d$/.test(requested)
      ? Number(requested)
      : thisYear
  const data = await readLeaveAdmin(year === thisYear ? today : `${year}-01-01`)
  // 입사일 기준은 사람마다 기간이 달라 지금 기간만 봅니다.
  if (data.settings.calcMode === "hire_date" && year !== thisYear)
    redirect("/admin/leave")
  return (
    <AdminWorkspace>
      <div className="grid gap-5">
        <div className="space-y-1">
          <h1 className="text-[26px] font-bold tracking-tight">연차 관리</h1>
          <p className="text-sm break-keep text-muted-foreground">
            휴가 승인은 [연차] 화면의 [직원 연차] 탭에서 합니다.
          </p>
        </div>
        <LeaveSettingsSection settings={data.settings} />
        <EmployeesSection
          members={data.members}
          settings={data.settings}
          year={year}
          today={today}
        />
        <HolidaysSection holidays={data.holidays} />
        <FormerSection former={data.former} />
      </div>
    </AdminWorkspace>
  )
}
