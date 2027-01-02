import { formatDate } from "@/lib/format"
import {
  formatDays,
  halfLabels,
  statusLabels,
  unitLabels,
} from "@/lib/leave/labels"
import type { FormerEmployee } from "@/lib/leave/rpc"

const day = (value: string) => formatDate(value, "yyyy. MM. dd.")

function Records({ person }: { person: FormerEmployee }) {
  return (
    <div className="mt-2 grid gap-3 text-[13px] tabular-nums">
      <p className="text-muted-foreground">
        입사일 {person.hireDate ? day(person.hireDate) : "없음"}
      </p>
      {person.requests.length > 0 && (
        <ul className="divide-y rounded-[10px] border">
          {person.requests.map((item, index) => (
            <li key={index} className="px-3 py-2 wrap-anywhere">
              <span className="font-medium">
                {day(item.startsOn)}
                {item.endsOn !== item.startsOn && ` ~ ${day(item.endsOn)}`}
              </span>
              <span className="ml-2">
                {item.half ? halfLabels[item.half] + " " : ""}
                {unitLabels[item.unit]}
                {item.startsAt ? ` ${item.startsAt}부터` : ""} ·{" "}
                {formatDays(
                  item.minutes / item.dayMinutes,
                  item.dayMinutes / 60
                )}{" "}
                · {statusLabels[item.status]}
              </span>
              {item.reason && (
                <span className="block text-muted-foreground">
                  {item.reason}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {person.accruals.length > 0 && (
        <ul className="grid gap-1 text-muted-foreground">
          {person.accruals.map((item) => (
            <li key={item.startsOn}>
              {day(item.startsOn)} ~ {day(item.endsOn)} 자동 계산 {item.days}일
            </li>
          ))}
        </ul>
      )}
      {person.grants.length > 0 && (
        <ul className="grid gap-1 text-muted-foreground">
          {person.grants.map((item, index) => (
            <li key={index} className="wrap-anywhere">
              {day(item.appliesOn)}{" "}
              {item.kind === "total" ? "총 일수" : "추가·차감"} {item.days}일{" "}
              {item.memo}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function FormerSection({ former }: { former: FormerEmployee[] }) {
  if (former.length === 0) return null
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-xs sm:px-5">
      <h2 className="font-semibold">퇴사자 연차 기록</h2>
      <p className="mt-1.5 text-sm leading-6 break-keep text-muted-foreground">
        탈퇴·삭제한 회원의 기록입니다. 휴가 서류 보존 의무에 맞춰 3년 동안 두고
        그 뒤 자동으로 지웁니다.
      </p>
      <ul className="mt-2 divide-y">
        {former.map((person) => (
          <li key={person.id} className="py-3">
            <details>
              <summary className="cursor-pointer">
                <span className="font-medium wrap-anywhere">{person.name}</span>
                <span className="ml-2 text-xs text-muted-foreground tabular-nums">
                  {day(person.leftOn)} 퇴사 · {day(person.purgeOn)}까지 보존
                </span>
              </summary>
              <Records person={person} />
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}
