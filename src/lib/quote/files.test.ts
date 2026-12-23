import { describe, expect, it } from "vitest"

import {
  attachmentHeader,
  excelFileName,
  excelSheetNames,
  pdfFileName,
  pdfPlanIndex,
  safeFileName,
} from "./files"

describe("견적 파일명", () => {
  it("행사명이 없으면 기본 파일명, 있으면 금지 문자를 바꾼 파일명을 사용합니다", () => {
    expect(excelFileName("   ")).toBe("견적서.xlsx")
    expect(excelFileName("  전시/체험: 사전\n운영  ")).toBe(
      "견적서_전시-체험- 사전-운영.xlsx"
    )
  })
  it("시트의 금지 문자와 중복, 예약어와 양끝 작은따옴표를 처리합니다", () => {
    expect(
      excelSheetNames([
        "제안:/\\?*[]",
        "A/B",
        "a:b",
        "A-B",
        "History",
        "'안'",
        " ",
      ])
    ).toEqual([
      "제안-------",
      "A-B",
      "a-b (2)",
      "A-B (3)",
      "History (2)",
      "-안-",
      "7안",
    ])
  })
  it("자른 뒤 겹쳐도 유효한 31자 이하의 시트 이름을 만듭니다", () => {
    const long = "한".repeat(31)
    const names = excelSheetNames([long + "1", long + "2", "🎈".repeat(20)])
    expect(names[0]).toBe(long)
    expect(names[1]).toBe("한".repeat(27) + " (2)")
    expect(
      names.every((name) => name.length <= 31 && name.isWellFormed())
    ).toBe(true)
  })
  const number = "S-miles : 20261223_01"
  it("하나뿐인 안은 번호만, 여러 안은 번호와 선택한 안 이름을 씁니다", () => {
    expect(pdfFileName(number)).toBe("견적서_S-miles - 20261223_01.pdf")
    expect(pdfFileName(number, "제안/수정")).toBe(
      "견적서_S-miles - 20261223_01_제안-수정.pdf"
    )
  })
  it("경로 구분자, 금지 문자와 제어 문자를 바꿉니다", () => {
    for (const char of '/\\:*?"<>|\r\n\t\0\u2028\u2029') {
      expect(safeFileName("앞" + char + "뒤")).toBe("앞-뒤")
    }
  })
  it("한글과 공백, 따옴표와 괄호를 헤더에 인코딩하고 기본 파일명도 제공합니다", () => {
    const name = pdfFileName(number, "봄 '기획' (1차)\r\n")
    const header = attachmentHeader(name, "quotation.pdf")
    const [prefix, encoded] = header.split("''")
    expect(prefix).toBe('attachment; filename="quotation.pdf"; filename*=UTF-8')
    expect(encoded).not.toMatch(/['()\s]/)
    expect(decodeURIComponent(encoded)).toBe(name)
  })
})

describe("PDF 안 번호", () => {
  const index = (query: string) => pdfPlanIndex(new URLSearchParams(query))
  it("생략하면 첫 안, 번호가 있으면 탭 순서대로 선택합니다", () => {
    expect(index("")).toBe(0)
    expect(index("plan=1")).toBe(0)
    expect(index("plan=12")).toBe(11)
  })
  it("잘못된 값을 첫 안으로 대체하지 않습니다", () => {
    for (const value of [
      "",
      "0",
      "-1",
      "01",
      "1.5",
      "1e0",
      "+1",
      "%2B1",
      "1&plan=2",
      "9007199254740992",
    ]) {
      expect(index("plan=" + value)).toBeNull()
    }
  })
})
