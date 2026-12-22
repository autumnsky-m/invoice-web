import type { ProjectFolder, QuoteListRow } from "@/lib/quote/types"

export function normalizeProjectName(value: string) {
  return value.trim().replace(/\s+/g, " ")
}

function newestFirst(a: QuoteListRow, b: QuoteListRow) {
  return b.issueDate.localeCompare(a.issueDate)
}

export function groupProjects(
  rows: QuoteListRow[],
  manualNames: readonly string[]
): { folders: ProjectFolder[]; unfiled: QuoteListRow[] } {
  const manual = new Set(manualNames.map(normalizeProjectName).filter(Boolean))
  const groups = new Map<string, QuoteListRow[]>()
  const unfiled: QuoteListRow[] = []
  for (const row of rows) {
    const name = normalizeProjectName(row.title)
    if (!name) {
      unfiled.push(row)
      continue
    }
    const quotes = groups.get(name)
    if (quotes) quotes.push(row)
    else groups.set(name, [row])
  }

  const folders = Array.from(groups, ([name, quotes]) => {
    quotes.sort(newestFirst)
    return {
      name,
      quotes,
      latestIssueDate: quotes[0].issueDate,
      manual: manual.has(name),
    }
  })
  folders.sort((a, b) => b.latestIssueDate.localeCompare(a.latestIssueDate))

  // 직접 만든 빈 폴더는 등록한 순서 그대로 날짜가 있는 폴더 앞에 둡니다.
  const empty = Array.from(manual)
    .filter((name) => !groups.has(name))
    .map((name) => ({ name, quotes: [], latestIssueDate: null, manual: true }))
  return { folders: [...empty, ...folders], unfiled: unfiled.sort(newestFirst) }
}

export function matchesProjectText(value: string, query: string) {
  return normalizeProjectName(value)
    .toLowerCase()
    .includes(normalizeProjectName(query).toLowerCase())
}

export function matchesQuote(row: QuoteListRow, query: string) {
  return [row.title, row.clientName, row.alias ?? ""].some((value) =>
    matchesProjectText(value, query)
  )
}

export function quoteDisplayName(row: QuoteListRow) {
  return row.alias?.trim() || row.title.trim() || "(행사명 없음)"
}
