import { expect, it } from "vitest"

import { companySchema, inviteToken } from "./auth"

const token = "0123456789abcdef".repeat(3)

it("초대 링크 전체와 토큰만 받는다", () => {
  expect(inviteToken(`https://company.example/invite/${token}`)).toBe(token)
  expect(inviteToken(`  ${token} `)).toBe(token)
  expect(inviteToken(`https://company.example/quotes/${token}`)).toBeNull()
  expect(inviteToken(`https://company.example/invite/${token}?x=1`)).toBeNull()
  expect(inviteToken(token.slice(1))).toBeNull()
})

it("회사명과 이름은 비울 수 없다", () => {
  expect(companySchema.safeParse({ companyName: " ", name: "a" }).success).toBe(
    false
  )
  expect(companySchema.safeParse({ companyName: "a", name: "" }).success).toBe(
    false
  )
})
