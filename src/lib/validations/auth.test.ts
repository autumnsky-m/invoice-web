import { assert, describe, expect, it } from "vitest"

import {
  changePasswordSchema,
  forgotPasswordSchema,
  googleApplicationSchema,
  loginSchema,
  profileSchema,
  resetPasswordSchema,
  signupSchema,
} from "./auth"

describe("로그인 입력", () => {
  it("빈 이메일과 비밀번호는 입력 순서대로 필수 안내를 반환한다", () => {
    const result = loginSchema.safeParse({ email: "   ", password: "" })
    assert(!result.success)
    expect(
      result.error.issues.map(({ path, message }) => [path[0], message])
    ).toEqual([
      ["email", "이메일을 입력해 주세요."],
      ["password", "비밀번호를 입력해 주세요."],
    ])
  })

  it("이메일 형식 오류는 필수 안내와 구분한다", () => {
    const result = loginSchema.safeParse({ email: "name@", password: "a" })
    assert(!result.success)
    expect(result.error.issues).toMatchObject([
      { path: ["email"], message: "올바른 이메일 형식으로 입력해 주세요." },
    ])
  })

  it.each(["a", " a "])(
    "한 글자 이상인 비밀번호는 공백까지 그대로 보존한다",
    (password) => {
      expect(
        loginSchema.parse({ email: " user@example.com ", password })
      ).toEqual({
        email: "user@example.com",
        password,
      })
    }
  )
})

const credentials = { password: "abcdefgh", confirmPassword: "abcdefgh" }
const applicant = {
  name: "예시 이름",
  email: "test@example.com",
  ...credentials,
}

describe("회원가입 입력", () => {
  it("이름과 이메일 양쪽 공백은 제거하고 비밀번호의 공백은 보존한다", () => {
    const result = signupSchema.parse({
      name: "  예시 이름 ",
      email: " test@example.com ",
      password: "abcdefg ",
      confirmPassword: "abcdefg ",
    })
    expect(result.name).toBe(applicant.name)
    expect(result.email).toBe(applicant.email)
    expect(result.password).toBe("abcdefg ")
  })

  it("공백뿐인 이름과 잘못된 이메일을 구분한다", () => {
    const result = signupSchema.safeParse({
      ...applicant,
      name: "   ",
      email: "name@",
    })
    assert(!result.success)
    expect(result.error.issues.map(({ path }) => path[0])).toEqual([
      "name",
      "email",
    ])
  })
})

describe.each([
  ["회원가입", signupSchema],
  ["비밀번호 재설정", resetPasswordSchema],
  ["비밀번호 변경", changePasswordSchema],
] as const)("%s 비밀번호 검사", (_, schema) => {
  const input = { ...applicant, currentPassword: "a" }
  it("8자 이상이며 확인 값이 같아야 한다", () => {
    expect(schema.safeParse(input).success).toBe(true)
    const short = schema.safeParse({
      ...input,
      password: "abcdefg",
      confirmPassword: "abcdefg",
    })
    assert(!short.success)
    expect(short.error.issues).toMatchObject([{ path: ["password"] }])
  })

  it("확인 칸 누락과 불일치에는 각각 한 가지 안내만 표시한다", () => {
    for (const [confirmPassword, message] of [
      ["", "비밀번호를 다시 입력해 주세요."],
      ["abcdefgH", "비밀번호가 일치하지 않습니다."],
    ]) {
      const result = schema.safeParse({ ...input, confirmPassword })
      assert(!result.success)
      expect(result.error.issues).toMatchObject([
        { path: ["confirmPassword"], message },
      ])
    }
  })
})

describe("비밀번호 찾기와 변경", () => {
  it("찾기에는 올바른 이메일만 필요하다", () => {
    expect(
      forgotPasswordSchema.safeParse({ email: applicant.email }).success
    ).toBe(true)
    for (const email of ["", "name@", "    "]) {
      expect(forgotPasswordSchema.safeParse({ email }).success).toBe(false)
    }
  })

  it("내 계정에서 변경할 때만 현재 비밀번호를 추가로 요구한다", () => {
    expect(resetPasswordSchema.safeParse(credentials).success).toBe(true)
    for (const currentPassword of [undefined, ""]) {
      const result = changePasswordSchema.safeParse({
        ...credentials,
        currentPassword,
      })
      assert(!result.success)
      expect(result.error.issues).toMatchObject([{ path: ["currentPassword"] }])
    }
  })
})

describe("Google 가입 신청", () => {
  it("신청 이름의 공백을 다듬고 외부에서 넣은 이메일과 권한은 사용하지 않는다", () => {
    expect(
      googleApplicationSchema.parse({
        name: "  윤하은 ",
        email: "other@example.com",
        role: "admin",
      })
    ).toEqual({ name: "윤하은" })
  })
  it("공백만 입력한 이름을 거부한다", () => {
    expect(googleApplicationSchema.safeParse({ name: "  " }).success).toBe(
      false
    )
  })
})

describe("프로필 입력", () => {
  it("표시 이름은 공백만 넣을 수 없고 다른 계정 정보는 변경하지 않는다", () => {
    expect(profileSchema.safeParse({ name: "  " }).success).toBe(false)
    for (const schema of [profileSchema, googleApplicationSchema]) {
      expect(schema.safeParse({ name: "가".repeat(30) }).success).toBe(true)
      expect(schema.safeParse({ name: "가".repeat(31) }).success).toBe(false)
    }
    expect(
      profileSchema.parse({
        name: "  업무용  ",
        signupName: "새 이름",
        role: "admin",
      })
    ).toEqual({ name: "업무용" })
  })
})
