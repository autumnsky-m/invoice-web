import * as z from "zod"

/** 계정 설정 폼 검증 스키마 (zod) */

export const languageOptions = [
  { value: "ko", label: "한국어" },
  { value: "en", label: "English" },
  { value: "ja", label: "日本語" },
] as const

export const planOptions = [
  { value: "free", label: "무료", description: "개인 프로젝트용 기본 기능" },
  { value: "pro", label: "프로", description: "고급 기능과 우선 지원" },
  { value: "team", label: "팀", description: "팀 협업과 권한 관리" },
] as const

export const settingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "이름은 2자 이상이어야 합니다.")
    .max(20, "이름은 20자 이하여야 합니다."),
  email: z.email("올바른 이메일 형식이 아닙니다."),
  bio: z.string().max(160, "자기소개는 160자 이하로 작성해 주세요."),
  language: z.enum(["ko", "en", "ja"], "언어를 선택해 주세요."),
  plan: z.enum(["free", "pro", "team"], "요금제를 선택해 주세요."),
  emailNotifications: z.boolean(),
  marketing: z.boolean(),
})

export type SettingsValues = z.infer<typeof settingsSchema>
