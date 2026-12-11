import { describe, expect, it } from "vitest"
import type * as z from "zod"

import { loginSchema, signupSchema } from "./auth"

/** 검증 결과를 { 필드명: 오류 메시지 } 형태로 바꿉니다. */
function errorsOf(result: z.ZodSafeParseResult<unknown>) {
  return Object.fromEntries(
    (result.error?.issues ?? []).map((issue) => [
      issue.path.join("."),
      issue.message,
    ])
  )
}

describe("loginSchema", () => {
  it("올바른 입력을 통과시킨다", () => {
    const result = loginSchema.safeParse({
      email: "user@example.com",
      password: "anything",
      remember: false,
    })
    expect(result.success).toBe(true)
  })

  it("잘못된 이메일과 빈 비밀번호를 거부한다", () => {
    const result = loginSchema.safeParse({
      email: "not-an-email",
      password: "",
      remember: false,
    })
    expect(result.success).toBe(false)
    expect(errorsOf(result)).toEqual({
      email: "올바른 이메일 형식이 아닙니다.",
      password: "비밀번호를 입력해 주세요.",
    })
  })
})

describe("signupSchema", () => {
  const valid = {
    name: "홍길동",
    email: "user@example.com",
    password: "abcd1234",
    confirmPassword: "abcd1234",
    terms: true,
  }

  it("올바른 입력을 통과시킨다", () => {
    expect(signupSchema.safeParse(valid).success).toBe(true)
  })

  it("이름 앞뒤 공백을 제거한다", () => {
    const result = signupSchema.parse({ ...valid, name: "  홍길동  " })
    expect(result.name).toBe("홍길동")
  })

  it("숫자가 없는 비밀번호를 거부한다", () => {
    const result = signupSchema.safeParse({
      ...valid,
      password: "abcdefgh",
      confirmPassword: "abcdefgh",
    })
    expect(errorsOf(result).password).toBe(
      "영문과 숫자를 모두 포함해야 합니다."
    )
  })

  it("비밀번호 확인이 다르면 confirmPassword 필드에 오류를 표시한다", () => {
    const result = signupSchema.safeParse({
      ...valid,
      confirmPassword: "different1",
    })
    expect(errorsOf(result).confirmPassword).toBe(
      "비밀번호가 일치하지 않습니다."
    )
  })

  it("약관에 동의하지 않으면 거부한다", () => {
    const result = signupSchema.safeParse({ ...valid, terms: false })
    expect(errorsOf(result).terms).toBe("이용약관에 동의해 주세요.")
  })
})
