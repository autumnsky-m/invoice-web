import { formatDate } from "@/lib/format"
import type { CalcMode, LeaveUnit } from "@/lib/validations/leave"

import type { LeaveSaveResult } from "./rpc"

type Failure = Extract<LeaveSaveResult, { ok: false }>["reason"]

export const saveMessages: Record<Failure, string> = {
  invalid: "입력한 내용을 다시 확인해 주세요.",
  conflict: "이미 처리했거나 저장한 내용과 다릅니다. 목록을 확인해 주세요.",
  not_found: "대상을 찾을 수 없습니다. 화면을 새로고침해 주세요.",
  forbidden: "권한이 없습니다.",
  locked: "관리자가 확정한 입사일은 바꿀 수 없습니다.",
  mode: "입사일 기준 자동 계산에서는 총 일수를 넣지 않습니다.",
  unit: "회사에서 허용하지 않는 사용 단위입니다.",
  no_holidays: "그해의 공휴일이 아직 없어 신청할 수 없습니다.",
  no_workday: "고른 기간에 근무일이 없습니다.",
  no_hire_date: "입사일을 먼저 입력해 주세요.",
  before_hire: "입사일 전의 날짜입니다.",
  split_period: "연차 기간이 바뀝니다. 기간별로 나눠 신청해 주세요.",
  overlap: "이미 신청한 휴가와 겹칩니다.",
  balance: "남은 연차가 부족합니다.",
  past: "지난 휴가는 대표·관리자만 취소할 수 있습니다.",
  self: "본인의 신청은 대표나 다른 관리자가 처리합니다.",
  failed: "저장하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.",
}

export const calcModeLabels: Record<CalcMode, string> = {
  manual: "직접 입력",
  hire_date: "입사일 기준 자동 계산",
}

export const unitLabels: Record<LeaveUnit, string> = {
  day: "종일",
  half: "반차",
  quarter: "반반차",
  hour: "시간",
}

export const halfLabels = { am: "오전", pm: "오후" }

export const statusLabels = {
  pending: "승인 대기",
  confirmed: "확정",
  rejected: "반려",
  cancelled: "취소",
}

// 고른 단위까지 나눠 쓸 수 있습니다.
export const smallestUnitLabels: Record<LeaveUnit, string> = {
  day: "1일 단위만",
  half: "반차까지",
  quarter: "반반차까지",
  hour: "1시간까지",
}

/** "오전 반차", "14:00부터 2시간" */
export function leaveTimeLabel(leave: {
  unit: LeaveUnit
  half: "am" | "pm" | null
  startsAt: string | null
  minutes: number
}) {
  if (leave.unit === "half")
    return `${halfLabels[leave.half ?? "am"]} ${unitLabels.half}`
  if (!leave.startsAt) return unitLabels.day
  const length =
    leave.unit === "quarter"
      ? unitLabels.quarter
      : `${Math.round((leave.minutes / 60) * 100) / 100}시간`
  return `${leave.startsAt}부터 ${length}`
}

/** "3월 2일 (화) – 3월 4일 (목)" */
export function leavePeriodLabel({
  startsOn,
  endsOn,
}: {
  startsOn: string
  endsOn: string
}) {
  const day = (value: string) => formatDate(value, "M월 d일 (EEE)")
  return startsOn === endsOn
    ? day(startsOn)
    : `${day(startsOn)} – ${day(endsOn)}`
}

/** 일수를 "12일 4시간"처럼 보여 줍니다. 하루는 dailyHours시간입니다. */
export function formatDays(days: number, dailyHours: number) {
  // DB가 셋째 자리까지 주는 일수라 시간은 둘째 자리에서 맞춥니다.
  const total = Math.round(Math.abs(days) * dailyHours * 100) / 100
  const whole = Math.floor(total / dailyHours)
  const hours = Math.round((total - whole * dailyHours) * 100) / 100
  const parts = [whole ? `${whole}일` : "", hours ? `${hours}시간` : ""]
  const text = parts.filter(Boolean).join(" ")
  if (!text) return "0일"
  return days < 0 ? `-${text}` : text
}
