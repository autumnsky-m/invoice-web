import { describe, expect, it } from "vitest"

import { homeFor, loginOrigin, loginPath, returnPath } from "./navigation"

it("저장 중 로그인이 끊기면 보던 문서로 돌아오게 한다", () => {
  const id = "282bed38-bd65-4ff3-957e-c80bf58beeda"
  expect(loginPath(`https://company.example/quotes/${id}`)).toBe(
    `/login?next=%2Fquotes%2F${id}`
  )
  expect(loginPath("https://company.example/q/secret")).toBe("/login")
  expect(loginPath("https://company.example/home")).toBe("/login")
  expect(loginPath("https://company.example/quotes")).toBe(
    "/login?next=%2Fquotes"
  )
  expect(loginPath("잘못된 값")).toBe("/login")
  expect(loginPath(null)).toBe("/login")
  expect(loginPath(`https://company.example/minutes/${id}`, true)).toBe(
    `/login?error=expired&next=%2Fminutes%2F${id}`
  )
  expect(loginPath("https://company.example/leave?tab=approve&extra=1")).toBe(
    "/login?next=%2Fleave%3Ftab%3Dapprove"
  )
  expect(loginPath("https://company.example/leave?tab=other")).toBe(
    "/login?next=%2Fleave"
  )
  expect(loginPath(null, true)).toBe("/login?error=expired")
})

describe("Google 로그인 복귀", () => {
  it.each([
    "https://example.org",
    "//example.org",
    "/\\example.org",
    "/%2Fexample.org",
    "/login",
    "/auth/callback",
    "/q/secret",
    "/quotes/../admin",
    "/minutes/example-1",
    "/minutes/282bed38-bd65-4ff3-957e-c80bf58beeda/presence",
    "/minutes?next=//example.org",
    "/trash?next=//example.org",
    ["/supplier"],
    undefined,
  ])("잘못된 주소 %j는 기본 화면만 허용", (value) => {
    expect(returnPath(value)).toBe("/home")
  })
  it("알려진 업무 화면과 견적·회의록 UUID만 복원", () => {
    for (const path of [
      "/home",
      "/leave?tab=approve",
      "/quotes",
      "/supplier",
      "/minutes",
      "/minutes/282bed38-bd65-4ff3-957e-c80bf58beeda",
      "/trash",
      "/admin/users",
      "/account/team",
      "/quotes/282bed38-bd65-4ff3-957e-c80bf58beeda",
    ])
      expect(returnPath(path)).toBe(path)
  })
  it("허용한 개발 주소와 배포 원본만 복귀 주소로 사용", () => {
    const site = "https://company.example"
    expect(loginOrigin("http://localhost:3000", site)).toBe(
      "http://localhost:3000"
    )
    expect(loginOrigin("http://127.0.0.1:3211", site)).toBe(
      "http://127.0.0.1:3211"
    )
    expect(loginOrigin(site, site)).toBe(site)
    expect(loginOrigin(site + ".invalid", site)).toBeNull()
    expect(loginOrigin(null, site)).toBeNull()
    expect(
      loginOrigin("http://company.example", "http://company.example")
    ).toBeNull()
  })
})
it("승인된 회원만 홈으로 보낸다", () => {
  expect(homeFor("signed-out")).toBe("/login")
  expect(homeFor("unavailable")).toBe("/login?error=service")
  for (const status of [
    "applicant",
    "pending",
    "rejected",
    "suspended",
    "withdrawn",
  ] as const)
    expect(homeFor(status)).toBe("/account/status")
  expect(homeFor("approved")).toBe("/home")
})

it("초대 주소는 로그인 뒤 돌아오되 토큰을 주소 인자에 남기지 않는다", () => {
  const path = `/invite/${"a".repeat(48)}`
  expect(returnPath(path)).toBe(path)
  expect(returnPath("/invite/짧은값")).toBe("/home")
  expect(returnPath(`${path}/../admin`)).toBe("/home")
  expect(loginPath(`https://company.example${path}`)).toBe("/login")
})
