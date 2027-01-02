import { z } from "zod"

const email = z
  .string()
  .trim()
  .min(1, "이메일을 입력해 주세요.")
  .pipe(z.email("올바른 이메일 형식으로 입력해 주세요."))

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "비밀번호를 입력해 주세요."),
})

export const forgotPasswordSchema = z.object({ email })

const passwordFields = {
  password: z.string().min(8, "비밀번호는 8자 이상 입력해 주세요."),
  confirmPassword: z.string().min(1, "비밀번호를 다시 입력해 주세요."),
}

function passwordsMatch(values: { password: string; confirmPassword: string }) {
  return !values.confirmPassword || values.password === values.confirmPassword
}

const mismatch = {
  path: ["confirmPassword"],
  message: "비밀번호가 일치하지 않습니다.",
}

// DB의 profiles_name_length 제약과 같은 값입니다.
export const nameMaxLength = 30
const memberName = (required: string) =>
  z
    .string()
    .trim()
    .min(1, required)
    .max(nameMaxLength, `이름은 ${nameMaxLength}자까지 입력할 수 있습니다.`)

// DB의 companies 이름 제약과 같은 값입니다.
export const companyNameMaxLength = 100
export const companySchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(1, "회사명을 입력해 주세요.")
    .max(
      companyNameMaxLength,
      `회사명은 ${companyNameMaxLength}자까지 입력할 수 있습니다.`
    ),
  name: memberName("이름을 입력해 주세요."),
})

// 초대 링크 전체나 토큰만 붙여 넣어도 받습니다.
export function inviteToken(value: string) {
  return /(?:^|\/invite\/)([a-f0-9]{48})\/?$/.exec(value.trim())?.[1] ?? null
}
export const inviteLinkSchema = z.object({
  link: z
    .string()
    .refine(
      (value) => inviteToken(value) !== null,
      "초대 링크를 확인해 주세요."
    ),
})

export const profileSchema = z.object({
  name: memberName("표시 이름을 입력해 주세요."),
})

export const googleApplicationSchema = z.object({
  name: memberName("이름을 입력해 주세요."),
})

export const signupSchema = googleApplicationSchema
  .extend({
    email,
    ...passwordFields,
  })
  .refine(passwordsMatch, mismatch)

export const resetPasswordSchema = z
  .object({ currentPassword: z.string().optional(), ...passwordFields })
  .refine(passwordsMatch, mismatch)

export const changePasswordSchema = resetPasswordSchema.refine(
  ({ currentPassword }) => !!currentPassword,
  { path: ["currentPassword"], message: "현재 비밀번호를 입력해 주세요." }
)

export type LoginValues = z.infer<typeof loginSchema>
export type SignupValues = z.infer<typeof signupSchema>
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>
