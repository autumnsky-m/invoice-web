import { formatDate } from "@/lib/format"
import { meetingTime } from "./list"
import {
  numberLines,
  toDocument,
  topicRoles,
  type Kind,
  type LineAttrs,
} from "./outline"
import { listItems, type PublicMinutes } from "./public"

export type ExportRun = {
  text: string
  bold?: boolean
  italic?: boolean
  strike?: boolean
  highlight?: boolean
  code?: boolean
  link?: string
  resultHeading?: boolean
}

export type ExportLine = {
  kind: Kind
  indent: number
  runs: ExportRun[]
}

export type ExportCell = {
  lines: ExportLine[]
  span: number
  style: "text" | "title" | "label" | "center" | "header" | "side"
}

export type ExportTable = {
  // 열 너비는 A4 본문 170mm를 기준으로 한다.
  widths: number[]
  rows: ExportCell[][]
  // PDF만 쪽마다 머리글을 반복한다. Word는 표 전체에 왼쪽 항목 칸을 병합한다.
  repeatPdfHeader?: boolean
  // 회의 내용은 서로 다른 비고의 시작 위치를 맞출 때만 내부적으로 행을 나눈다.
  continuous?: boolean
  // 짧은 문서의 양식을 유지하되 내용이 많으면 행이 늘어나도록 한다. 단위는 pt.
  minHeights: number[]
}

export const labelFill = "D9E2F3"
export const gridColor = "000000"
export const resultBlue = "1F4E79"

function plain(text: string): ExportLine {
  return { kind: "paragraph", indent: 0, runs: [{ text }] }
}
function cell(
  content: string | ExportLine[],
  span = 1,
  style: ExportCell["style"] = "text"
): ExportCell {
  return {
    lines: typeof content === "string" ? [plain(content)] : content,
    span,
    style,
  }
}
const label = (text: string) => cell(text, 1, "label")
const header = (text: string) => cell(text, 1, "header")
const side = (text?: string) =>
  cell(text ? [plain("회의"), plain(text)] : "", 1, "side")
const date = (value: string) =>
  value ? formatDate(value, "yyyy. MM. dd.") : ""
const entry = (value: string) => value.trim() || "[미기재]"

function information(data: PublicMinutes): ExportTable {
  const when = [date(data.meetingDate), meetingTime(data)]
    .filter(Boolean)
    .join(" ")
  return {
    widths: [25, 60, 25, 60],
    minHeights: [50, 20, 20, 20, 20],
    rows: [
      [cell("회의록", 4, "title")],
      [
        label("회의 일시"),
        cell(entry(when)),
        label("회의 장소"),
        cell(entry(data.location)),
      ],
      [
        label("작성자"),
        cell(entry(data.author)),
        label("작성일"),
        cell(entry(date(data.writtenOn))),
      ],
      [label("회의 안건"), cell(entry(data.agenda), 3)],
      [
        label("참석자"),
        cell(entry(data.attendees.filter((n) => n.trim()).join(", ")), 3),
      ],
    ],
  }
}

function body(
  topics: PublicMinutes["topics"],
  resultTable: ExportTable
): ExportTable {
  const doc = toDocument(topics)
  const numbers = numberLines(doc)
  const rows = [[side("내용"), header("내용"), header("비고")]]
  let group: ExportLine[] = []
  let note = ""
  function flush() {
    if (!group.length) return
    rows.push([side(), cell(group), cell(note)])
    group = []
  }
  doc.forEach((node, position) => {
    const { kind, indent, role, checked, note: memo } = node.attrs as LineAttrs
    if (kind === "heading" && memo.trim()) {
      flush()
      note = memo
    }
    const runs: ExportRun[] = []
    if (role) runs.push({ text: "[" + topicRoles[role] + "] ", bold: true })
    if (kind === "number") runs.push({ text: numbers.get(position) + ". " })
    if (kind === "bullet") runs.push({ text: "• " })
    if (kind === "check") runs.push({ text: checked ? "☑ " : "☐ " })
    node.forEach((child) => {
      const run: ExportRun = { text: child.text ?? "" }
      if (kind === "check" && checked) run.strike = true
      for (const mark of child.marks) {
        const type = mark.type.name
        if (type === "link") run.link = mark.attrs.href
        else if (
          type === "bold" ||
          type === "italic" ||
          type === "strike" ||
          type === "code" ||
          type === "highlight"
        )
          run[type] = true
      }
      runs.push(run)
    })
    const previous = group.at(-1)
    if (
      kind === "code" &&
      previous?.kind === "code" &&
      previous.indent === indent
    ) {
      previous.runs.push({ text: "\n" }, ...runs)
    } else group.push({ kind, indent, runs })
  })
  flush()
  // 결과가 기본 7줄(업무 한 줄과 세 항목의 제목·내용)보다 길면 그만큼 빈칸을 줄인다.
  let resultLines = 0
  for (const row of resultTable.rows.slice(1)) {
    for (const line of row[1].lines) {
      resultLines++
      for (const run of line.runs)
        resultLines += run.text.match(/\n/g)?.length ?? 0
    }
  }
  const room = Math.max(20, 312 - Math.max(0, resultLines - 7) * 20)
  return {
    widths: [15, 140, 15],
    repeatPdfHeader: true,
    continuous: true,
    rows,
    // 여러 비고가 있을 때에는 다음 비고가 불필요하게 밀리지 않게 한다.
    minHeights: rows.length === 2 ? [20, room] : rows.map(() => 20),
  }
}

function detail(name: string, value: string): ExportLine {
  return {
    kind: "paragraph",
    indent: 0,
    runs: [{ text: name + "  ", bold: true }, { text: value }],
  }
}

function results(data: PublicMinutes): ExportTable {
  const rows = [[side("결과"), header("To do"), header("일정")]]
  if (!data.tasks.length) rows.push([side(), cell("없음"), cell("")])
  for (const task of data.tasks) {
    rows.push([
      side(),
      cell([
        detail(
          entry(task.content),
          "(담당자  " + (task.assignee.trim() || "[미정]") + ")"
        ),
      ]),
      cell(task.due.trim() || "[미정]", 1, "center"),
    ])
  }
  function section(name: string, items: string[]) {
    const lines: ExportLine[] = [
      {
        kind: "paragraph",
        indent: 0,
        runs: [{ text: name, bold: true, resultHeading: true }],
      },
    ]
    for (const item of listItems(items)) {
      lines.push({
        kind: "bullet",
        indent: 1,
        runs: [{ text: "•  " + item }],
      })
    }
    if (lines.length === 1) lines.push(plain("없음"))
    rows.push([side(), cell(lines), cell("")])
  }
  section("주요 결정사항", data.decisions)
  section(
    "미결정 사안",
    data.unresolved
      .filter(({ issue, reason }) => issue.trim() || reason.trim())
      .map(
        ({ issue, reason }) => entry(issue) + "\n보류 사유  " + entry(reason)
      )
  )
  section("다음 회의 안건", data.nextAgenda.split(/\r\n?|\n/))
  return {
    widths: [21.5, 128.5, 20],
    rows,
    repeatPdfHeader: true,
    minHeights: rows.map(() => 20),
  }
}

// 문서 본문에는 공개 항목만 허용한다. 회의명은 회원용 다운로드의 파일명에서만 쓴다.
export function minutesTables(data: PublicMinutes): ExportTable[] {
  const resultTable = results(data)
  return [
    information(data),
    body(data.topics, resultTable),
    resultTable,
    {
      widths: [23, 147],
      minHeights: [42],
      rows: [[label("특이사항"), cell(data.remarks.trim() || "없음")]],
    },
  ]
}
