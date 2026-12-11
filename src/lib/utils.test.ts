import { describe, expect, it } from "vitest"

import { isActivePath } from "./utils"

describe("isActivePath", () => {
  it("홈('/')은 정확히 홈일 때만 활성", () => {
    expect(isActivePath("/", "/")).toBe(true)
    expect(isActivePath("/dashboard", "/")).toBe(false)
  })

  it("같은 주소와 하위 페이지에서 활성", () => {
    expect(isActivePath("/settings", "/settings")).toBe(true)
    expect(isActivePath("/settings/profile", "/settings")).toBe(true)
  })

  it("이름만 비슷한 다른 주소는 비활성", () => {
    expect(isActivePath("/settings-old", "/settings")).toBe(false)
  })
})
