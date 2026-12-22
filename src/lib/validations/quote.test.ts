import { describe, expect, it } from "vitest"

import { supplierSchema } from "./quote"

const empty = {
  companyName: "",
  representative: "",
  businessNumber: "",
  address: "",
  businessType: "",
  businessItem: "",
  phone: "",
  fax: "",
}

describe("공급자 정보 저장", () => {
  it("발행 전에는 법인명을 포함한 모든 항목을 비울 수 있다", () => {
    expect(supplierSchema.parse(empty)).toEqual(empty)
  })

  it.each(["businessNumber", "phone", "fax"])(
    "%s에 숫자와 하이픈만 허용한다",
    (name) => {
      for (const value of ["000-00-00000", "00123", "0"]) {
        expect(supplierSchema.parse({ ...empty, [name]: value })).toMatchObject(
          { [name]: value }
        )
      }
      for (const value of [
        "숫자",
        "2a",
        "02 123",
        "+82",
        "12_34",
        "010(123)",
      ]) {
        const result = supplierSchema.safeParse({ ...empty, [name]: value })
        expect(result.success).toBe(false)
        expect(result.error?.issues[0].path).toEqual([name])
      }
    }
  )

  it("세 칸의 오류를 한 번에 반환하고 다른 항목에는 번호 규칙을 적용하지 않는다", () => {
    const result = supplierSchema.safeParse({
      ...empty,
      companyName: "예시 회사",
      address: "예시로 1 (2층)",
      businessNumber: "잘못된 번호",
      phone: "전화",
      fax: "팩스",
    })
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([
      "businessNumber",
      "phone",
      "fax",
    ])
  })
})
