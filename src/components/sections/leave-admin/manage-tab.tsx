import type { LeaveAdminData } from "@/lib/leave/rpc"

import { EmployeesSection } from "./employees-section"
import { PendingSection } from "./pending-section"

/** 연차 화면의 [직원 연차] 탭. 회사 설정·휴일·퇴사자 기록은 관리자 화면에만 있습니다. */
export function ManageTab({
  data,
  year,
  today,
  viewerId,
  isOwner,
}: {
  data: LeaveAdminData
  year: number
  today: string
  viewerId: string
  isOwner: boolean
}) {
  return (
    <div className="grid gap-4">
      {(data.settings.approvalRequired || data.pending.length > 0) && (
        <PendingSection
          pending={data.pending}
          activeIds={data.members.map((member) => member.id)}
          viewerId={viewerId}
          isOwner={isOwner}
        />
      )}
      <EmployeesSection
        members={data.members}
        settings={data.settings}
        year={year}
        today={today}
        base="work"
      />
    </div>
  )
}
