import { Badge } from "@/components/ui/badge"
import { leavePeriodLabel, leaveTimeLabel } from "@/lib/leave/labels"
import type { TeamLeave } from "@/lib/leave/rpc"

/** 선택한 날과 목록 보기의 휴가 한 줄. 사유는 달력에 보여 주지 않습니다. */
export function LeaveRows({ leaves }: { leaves: TeamLeave[] }) {
  return (
    <ul aria-label="휴가" className="divide-y">
      {leaves.map((item) => (
        <li
          key={item.id}
          className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 text-[13px] break-keep"
        >
          <Badge variant="outline">휴가</Badge>
          <span className="font-semibold wrap-anywhere">{item.name}</span>
          <span className="text-muted-foreground tabular-nums">
            {leaveTimeLabel(item)}
            {item.startsOn !== item.endsOn && ` · ${leavePeriodLabel(item)}`}
          </span>
          {item.status === "pending" && (
            <Badge
              variant="secondary"
              className="bg-warning text-warning-foreground"
            >
              승인 대기
            </Badge>
          )}
        </li>
      ))}
    </ul>
  )
}
