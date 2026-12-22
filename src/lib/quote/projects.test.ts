import { describe, expect, it } from "vitest"

import type { QuoteListRow } from "@/lib/quote/types"

import {
  groupProjects,
  matchesProjectText,
  matchesQuote,
  normalizeProjectName,
  quoteDisplayName,
} from "./projects"

function row(
  id: string,
  title: string,
  issueDate = "2026-12-22"
): QuoteListRow {
  return {
    id,
    title,
    clientName: "예시 기관",
    status: "draft",
    documentNumber: null,
    total: 123_000,
    issueDate,
  }
}

describe("프로젝트 폴더", () => {
  it("행사명의 공백만 정리하고 대소문자를 구별하며 광고주와 별칭은 묶는 기준에서 뺀다", () => {
    const original = row("a", "  행사\t  Expo ")
    const other = {
      ...row("b", "행사 Expo"),
      clientName: "다른 기관",
      alias: "최종안",
    }
    const lower = row("c", "행사 expo")
    expect(normalizeProjectName(original.title)).toBe("행사 Expo")
    const { folders } = groupProjects([original, other, lower], [" 행사  Expo"])
    expect(folders).toEqual([
      {
        name: "행사 Expo",
        quotes: [original, other],
        latestIssueDate: original.issueDate,
        manual: true,
      },
      {
        name: "행사 expo",
        quotes: [lower],
        latestIssueDate: lower.issueDate,
        manual: false,
      },
    ])
  })

  it("작성일 최신순으로 정렬하고 날짜가 같으면 원래 순서를 지킨다", () => {
    const rows = [
      row("a", "첫 행사", "2026-12-19"),
      row("b", "둘째 행사", "2026-12-21"),
      row("c", "첫 행사", "2026-12-21"),
      row("d", "셋째 행사"),
      row("e", "첫 행사", "2026-12-21"),
    ]
    const original = structuredClone(rows)
    const names = [" 빈 폴더 ", "둘째 행사", "빈  폴더", "", "새 폴더"] as const
    const { folders } = groupProjects(rows, names)
    expect(folders.map(({ name }) => name)).toEqual([
      "빈 폴더",
      "새 폴더",
      "셋째 행사",
      "첫 행사",
      "둘째 행사",
    ])
    expect(folders[3].quotes.map(({ id }) => id)).toEqual(["c", "e", "a"])
    expect(folders[3].latestIssueDate).toBe("2026-12-21")
    expect(rows).toEqual(original)
  })

  it("별칭이 있어도 빈 행사명은 미분류에 최신순으로 모은다", () => {
    const old = { ...row("a", "  \n", "2026-12-20"), alias: "후보" }
    const recent = row("b", "")
    expect(groupProjects([old, recent], ["  "])).toEqual({
      folders: [],
      unfiled: [recent, old],
    })
  })

  it("복제한 견적은 같은 폴더에 두고 행사명을 바꾸면 새 폴더로 옮긴다", () => {
    const original = row("a", "기본 행사")
    const copy = { ...original, id: "b" }
    expect(groupProjects([original, copy], []).folders[0].quotes).toEqual([
      original,
      copy,
    ])
    const moved = { ...copy, title: "변경 행사" }
    const { folders } = groupProjects([original, moved], [])
    expect(folders.map(({ quotes }) => quotes)).toEqual([[original], [moved]])
  })

  it("마지막 견적 삭제 후 직접 만든 폴더만 남고 빈 목록도 처리한다", () => {
    const manual = ["기본 행사"]
    const rows = [row("a", "기본 행사"), row("b", "임시 행사")]
    expect(groupProjects(rows, manual).folders).toHaveLength(2)
    expect(groupProjects([], manual).folders).toEqual([
      { name: "기본 행사", quotes: [], latestIssueDate: null, manual: true },
    ])
    expect(groupProjects([], [])).toEqual({ folders: [], unfiled: [] })
  })
})

describe("견적 이름과 검색", () => {
  const quote: QuoteListRow = {
    ...row("internal", "봄  Expo"),
    alias: "실내 Booth",
    documentNumber: "S-miles : 20261222_01",
    status: "published",
  }

  it("별칭, 행사명, 행사명 없음 순으로 표시한다", () => {
    expect(quoteDisplayName(quote)).toBe("실내 Booth")
    expect(quoteDisplayName({ ...quote, alias: "  " })).toBe(quote.title)
    expect(quoteDisplayName(row("a", " "))).toBe("(행사명 없음)")
  })

  it("정리된 공백과 대소문자를 기준으로 행사명·광고주·별칭의 일부만 검색한다", () => {
    expect(matchesProjectText("  대관  ABC ", "관\t ab")).toBe(true)
    for (const query of ["", "  ", " 봄 exp", "시  기", "BOO"]) {
      expect(matchesQuote(quote, query)).toBe(true)
    }
    for (const query of [
      "internal",
      "S-miles",
      "published",
      "123000",
      "2026",
    ]) {
      expect(matchesQuote(quote, query)).toBe(false)
    }
  })
})
