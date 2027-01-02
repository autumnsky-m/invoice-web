import { differenceInCalendarDays, parseISO } from "date-fns"
import { z } from "zod"

export const LEAVE_UNITS = ["day", "half", "quarter", "hour"] as const
export type LeaveUnit = (typeof LEAVE_UNITS)[number]
export const CALC_MODES = ["manual", "hire_date"] as const
export type CalcMode = (typeof CALC_MODES)[number]

const hours = "하루 근무시간은 1~8시간입니다."

// 웹 DB의 연차 함수와 같은 규칙입니다.
export const leaveSettingsSchema = z.object({
  approvalRequired: z.boolean(),
  calcMode: z.enum(CALC_MODES),
  smallestUnit: z.enum(LEAVE_UNITS),
  dailyHours: z.int(hours).min(1, hours).max(8, hours),
})
export type LeaveSettings = z.infer<typeof leaveSettingsSchema>

// 입력 칸의 글자를 그대로 받아 숫자로 바꿉니다.
const dayText = z
  .string()
  .trim()
  .regex(
    /^-?\d{1,3}(\.\d{1,3})?$/,
    "일수를 숫자로 입력해 주세요(소수점 셋째 자리까지)."
  )
  .transform(Number)
  .pipe(
    z
      .number()
      .min(-366, "366일까지 입력할 수 있습니다.")
      .max(366, "366일까지 입력할 수 있습니다.")
  )

export const leaveTotalSchema = z.object({
  days: dayText.pipe(z.number().min(0, "총 일수는 0 이상입니다.")),
})

export const adjustmentSchema = z.object({
  days: dayText.pipe(
    z.number().refine((value) => value !== 0, "0이 아닌 일수를 입력해 주세요.")
  ),
  memo: z.string().trim().max(200, "메모는 200자까지 입력할 수 있습니다."),
})

const date = z.iso.date("날짜를 선택해 주세요.")

export const hireDateSchema = z.object({
  hireDate: date.refine(
    (value) => value >= "1950-01-01",
    "입사일을 다시 확인해 주세요."
  ),
})

const clock = /^([01]\d|2[0-3]):[0-5]\d$/

// 웹 DB의 request_leave와 같은 규칙입니다. 일수·겹침·잔여는 서버가 검사합니다.
export const leaveRequestSchema = z
  .object({
    unit: z.enum(LEAVE_UNITS),
    startsOn: date,
    /** 종일 휴가의 마지막 날 */
    endsOn: date,
    /** 반차 */
    half: z.enum(["am", "pm"]),
    /** 반반차·시간 휴가의 시작 시각 */
    startsAt: z.string(),
    /** 시간 휴가의 시간 수 */
    hours: z.string(),
    reason: z.string().max(500, "사유는 500자까지 입력할 수 있습니다."),
  })
  .superRefine((value, context) => {
    const fail = (path: "endsOn" | "startsAt" | "hours", message: string) =>
      context.addIssue({ code: "custom", path: [path], message })
    if (value.unit === "day") {
      const days = differenceInCalendarDays(
        parseISO(value.endsOn),
        parseISO(value.startsOn)
      )
      if (days < 0) fail("endsOn", "마지막 날이 시작 날짜보다 빠릅니다.")
      if (days > 365) fail("endsOn", "1년까지 신청할 수 있습니다.")
    }
    const timed = value.unit === "quarter" || value.unit === "hour"
    if (timed && !clock.test(value.startsAt))
      fail("startsAt", "시작 시각을 입력해 주세요.")
    if (value.unit === "hour" && !/^[1-8]$/.test(value.hours))
      fail("hours", "시간은 1~8 사이의 숫자로 입력해 주세요.")
  })
export type LeaveRequestValues = z.infer<typeof leaveRequestSchema>

export const holidaySchema = z.object({
  day: date,
  name: z
    .string()
    .trim()
    .min(1, "휴일 이름을 입력해 주세요.")
    .max(50, "휴일 이름은 50자까지 입력할 수 있습니다."),
})
