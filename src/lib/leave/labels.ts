import type { CalcMode, LeaveUnit } from "@/lib/validations/leave"

import type { LeaveSaveResult } from "./rpc"

type Failure = Extract<LeaveSaveResult, { ok: false }>["reason"]

export const saveMessages: Record<Failure, string> = {
  invalid: "입력한 내용을 다시 확인해 주세요.",
  conflict: "이미 저장한 항목과 내용이 다릅니다. 목록을 확인해 주세요.",
  not_found: "대상을 찾을 수 없습니다. 화면을 새로고침해 주세요.",
  forbidden: "권한이 없습니다.",
  locked: "관리자가 확정한 입사일은 바꿀 수 없습니다.",
  mode: "입사일 기준 자동 계산에서는 총 일수를 넣지 않습니다.",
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
