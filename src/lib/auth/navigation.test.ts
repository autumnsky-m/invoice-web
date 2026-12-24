import { describe, expect, it } from "vitest"

import { homeFor, loginOrigin, returnPath } from "./navigation"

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
    "/trash?next=//example.org",
    ["/supplier"],
    undefined,
  ])("잘못된 주소 %j는 기본 화면만 허용", (value) => {
    expect(returnPath(value)).toBe("/quotes")
  })
  it("알려진 업무 화면과 견적 UUID만 복원", () => {
    for (const path of [
      "/supplier",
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
it("승인된 회원만 프로젝트로 보낸다", () => {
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
  expect(homeFor("approved")).toBe("/quotes")
})
