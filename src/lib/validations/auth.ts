import * as z from "zod"

/**
 * 인증 폼 검증 스키마 (zod)
 * 같은 스키마를 서버(Server Action / Route Handler)에서도 재사용할 수 있습니다.
 */

const email = z.email("올바른 이메일 형식이 아닙니다.")

const password = z
  .string()
  .min(8, "비밀번호는 8자 이상이어야 합니다.")
  .max(64, "비밀번호는 64자 이하여야 합니다.")

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "비밀번호를 입력해 주세요."),
  remember: z.boolean(),
})

export type LoginValues = z.infer<typeof loginSchema>

export const signupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "이름은 2자 이상이어야 합니다.")
      .max(20, "이름은 20자 이하여야 합니다."),
    email,
    password: password.regex(
      /^(?=.*[A-Za-z])(?=.*\d)/,
      "영문과 숫자를 모두 포함해야 합니다."
    ),
    confirmPassword: z.string().min(1, "비밀번호를 한 번 더 입력해 주세요."),
    terms: z.boolean().refine((value) => value, "이용약관에 동의해 주세요."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "비밀번호가 일치하지 않습니다.",
    path: ["confirmPassword"],
  })

export type SignupValues = z.infer<typeof signupSchema>
