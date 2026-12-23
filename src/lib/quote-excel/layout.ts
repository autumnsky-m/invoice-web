import type { CellValue, Worksheet, Workbook } from "exceljs"

import { formatDate } from "@/lib/format"
import { quoteLabels as labels } from "@/lib/quote/labels"
import { pngPrefix, type SupplierImages } from "@/lib/supplier-images"
import type { QuoteFormValues, Supplier } from "@/lib/validations/quote"

// 국문 견적서의 인쇄 영역은 A~H입니다. J~K에는 편집용 계산 조건을 둡니다.
const widths = [14.7, 17.4, 57.4, 9, 9.4, 15.6, 15.6, 26.6, 4, 18, 18]
export const won = "#,##0"

type Style = {
  bg?: string
  size?: number
  bold?: boolean
  align?: "center" | "right" | "left"
  format?: string
  indent?: number
}

export function setupSheet(sheet: Worksheet) {
  sheet.columns = widths.map((width) => ({ width }))
  sheet.views = [{ showGridLines: false, zoomScale: 80 }]
  sheet.pageSetup = {
    ...sheet.pageSetup,
    paperSize: 9,
    orientation: "portrait",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: "12:12",
    horizontalCentered: true,
    margins: {
      left: 0.25,
      right: 0.25,
      top: 0.75,
      bottom: 0.75,
      header: 0.51,
      footer: 0.51,
    },
  }
  sheet.headerFooter.oddFooter = "&C&P / &N"
  ;[42, 12, 19.5, 6.75, 20.25, 20.25, 20.25, 20.25, 20.25, 7.5, 16.5].forEach(
    (height, i) => {
      sheet.getRow(i + 1).height = height
    }
  )
}

function textHeight(text: string, width: number, size: number) {
  const capacity = Math.max(1, ((width - 1) * 10) / size)
  let lines = 0
  for (const line of text.split(/\r\n?|\n/)) {
    const length = line.replace(/[^\x20-\x7e]/gu, "  ").length
    lines += Math.max(1, Math.ceil(length / capacity))
  }
  return Math.min(409, 3 + lines * size * 1.46)
}

const thin = { style: "thin" } as const
const hair = { style: "hair" } as const
const medium = { style: "medium" } as const

export function cell(
  sheet: Worksheet,
  row: number,
  column: number,
  value: CellValue,
  style: Style = {},
  span = 1,
  height = 1
) {
  const last = column + span - 1
  if (span > 1 || height > 1)
    sheet.mergeCells(row, column, row + height - 1, last)
  const target = sheet.getCell(row, column)
  const { bg, size = 11, bold, align = "left", format, indent = 0 } = style
  target.font = { name: "돋움", size, bold, color: { argb: "FF000000" } }
  target.alignment = {
    horizontal: align,
    vertical: "middle",
    indent,
    wrapText: typeof value === "string",
    shrinkToFit: typeof value !== "string",
  }
  const provider = row >= 5 && row <= 9 && column >= 4 && column <= 8
  if ((row >= 12 && column <= 8) || provider) {
    target.border = {
      left: column === (provider ? 4 : 1) ? thin : hair,
      right: last === 8 ? thin : hair,
      top: row === (provider ? 5 : 12) ? thin : hair,
      bottom:
        (provider && row + height - 1 === 9) || bg === "FCD5B5" ? thin : hair,
    }
  }
  if (bg)
    target.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF" + bg },
    }
  if (format) target.numFmt = format
  target.value = value
  const width =
    widths.slice(column - 1, column - 1 + span).reduce((a, b) => a + b) -
    indent * 3
  const required =
    typeof value === "string" ? textHeight(value, width, size) : 0
  const perLine = Math.ceil(required / height)
  for (let index = row; index < row + height; index++) {
    const line = sheet.getRow(index)
    line.height = Math.max(line.height ?? 19.5, perLine)
  }
  return target
}

export function writeHeader(
  sheet: Worksheet,
  quote: QuoteFormValues,
  name: string,
  s: Supplier,
  documentNumber: string | null,
  hasSeal: boolean
) {
  const title = { bottom: { style: "thick" as const } }
  cell(sheet, 1, 1, "견 적 서", { size: 24 }, 5).border = title
  cell(sheet, 1, 6, null, {}, 3).border = title
  cell(sheet, 3, 4, documentNumber, { size: 9, align: "center" }, 5).border = {
    left: medium,
    right: medium,
    top: medium,
    bottom: medium,
  }
  const event = { size: 10, bold: true }
  const date = quote.issueDate ? formatDate(quote.issueDate) : ""
  const validity = [
    date && "작성일 " + date,
    quote.validDays == null ? "" : "작성일로부터 " + quote.validDays + "일",
  ]
    .filter(Boolean)
    .join(" · ")
  const fields = [
    [3, labels.clientName, quote.clientName],
    [
      5,
      labels.eventPeriod,
      [quote.eventPeriod, quote.venue && labels.venue + "  " + quote.venue]
        .filter(Boolean)
        .join("\n"),
    ],
    [6, labels.title, quote.title],
    [7, "견적액", null],
    [8, labels.paymentTerms, quote.paymentTerms],
    [9, labels.validity, validity],
  ] as const
  for (const [row, label, value] of fields) {
    cell(sheet, row, 1, label + " :", { ...event, align: "center" })
    if (value !== null) cell(sheet, row, 2, value, event, 2)
  }
  cell(sheet, 7, 3, "(부가가치세 별도)", { ...event, indent: 1 })
  const info = { size: 9, align: "center" } as const
  const labelsByField = labels.supplier
  cell(sheet, 5, 4, "공\n급\n자", { ...info, bg: "C0C0C0" }, 1, 5)
  cell(sheet, 5, 5, labelsByField.businessNumber, info, 2)
  cell(sheet, 5, 7, s.businessNumber, info, 2)
  cell(sheet, 7, 5, labelsByField.address, info)
  cell(sheet, 7, 6, s.address, info, 3)
  const pairs = [
    [6, "companyName", "representative"],
    [8, "businessType", "businessItem"],
    [9, "phone", "fax"],
  ] as const
  for (const [row, left, right] of pairs) {
    cell(sheet, row, 5, labelsByField[left], info)
    cell(sheet, row, 6, s[left], info)
    cell(sheet, row, 7, labelsByField[right], info)
    const reserved = hasSeal && row === 6
    cell(
      sheet,
      row,
      8,
      s[right],
      reserved ? { size: 9, align: "right", indent: 4 } : info
    )
    if (reserved)
      sheet.getRow(row).height = Math.max(40, sheet.getRow(row).height)
  }
  cell(sheet, 11, 1, labels.introduction, { size: 9 }, 3)
  cell(sheet, 11, 4, name, { size: 9, align: "right" }, 5)
}

export function addPictures(book: Workbook, images: SupplierImages) {
  // 저장 시 검증한 PNG의 IHDR 크기로 가로세로 비율을 유지합니다.
  function picture(source: string | null, maxW: number, maxH: number) {
    if (!source) return null
    const bytes = Buffer.from(source.slice(pngPrefix.length), "base64")
    const w = bytes.readUInt32BE(16),
      h = bytes.readUInt32BE(20)
    const scale = Math.min(maxW / w, maxH / h)
    return {
      id: book.addImage({ base64: source, extension: "png" }),
      ext: { width: Math.round(w * scale), height: Math.round(h * scale) },
    }
  }
  const logo = picture(images.logo, 142, 44)
  const seal = picture(images.seal, 46, 46)
  // ExcelJS의 소수 열 위치는 사용자가 지정한 열 너비에서 픽셀과 달라집니다.
  // H열 안의 고정 여백을 Office 문서 단위(96dpi에서 픽셀당 9525)로 명시합니다.
  function anchor(row: number, width: number, top: number) {
    return {
      col: 7,
      row,
      nativeCol: 7,
      nativeRow: row,
      nativeColOff: (178 - width) * 9525,
      nativeRowOff: Math.round(top * 9525),
    }
  }
  return (sheet: Worksheet) => {
    if (logo)
      sheet.addImage(logo.id, {
        tl: anchor(0, logo.ext.width, (56 - logo.ext.height) / 2),
        ext: logo.ext,
        editAs: "oneCell",
      })
    if (seal)
      sheet.addImage(seal.id, {
        tl: anchor(
          5,
          seal.ext.width,
          ((sheet.getRow(6).height * 4) / 3 - seal.ext.height) / 2
        ),
        ext: seal.ext,
        editAs: "oneCell",
      })
  }
}
