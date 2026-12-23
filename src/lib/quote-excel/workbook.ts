import { Workbook, type Worksheet } from "exceljs"

import { calculatePlan, type Calculation } from "@/lib/quote/calculate"
import { excelSheetNames } from "@/lib/quote/files"
import { groupItems } from "@/lib/quote/group-items"
import { quoteLabels as labels } from "@/lib/quote/labels"
import type {
  QuoteFormValues,
  QuoteItem,
  QuotePlan,
  Supplier,
} from "@/lib/validations/quote"

import { noImages, type SupplierImages } from "@/lib/supplier-images"
import { cell, setupSheet, won, writeHeader, addPictures } from "./layout"

const right = { align: "right" } as const
const money = { ...right, format: won }

function writeDetail(
  sheet: Worksheet,
  r: number,
  item: QuoteItem,
  result: number | null
) {
  const {
    description,
    quantity,
    days,
    unitPrice,
    manualAmount,
    excluded,
    note,
  } = item
  cell(sheet, r, 3, description)
  cell(sheet, r, 4, quantity, { align: "center" })
  cell(sheet, r, 5, days, { align: "center" })
  cell(sheet, r, 6, unitPrice, money)
  const amount = excluded
    ? 0
    : (manualAmount ?? {
        formula: `IF(OR(D${r}="",E${r}=""),"",D${r}*E${r}*F${r})`,
        result: result ?? "",
      })
  cell(sheet, r, 7, amount, money)
  cell(
    sheet,
    r,
    8,
    excluded ? [labels.excluded, note].filter(Boolean).join("\n") : note
  )
}

function writeItems(sheet: Worksheet, plan: QuotePlan, amounts: Calculation) {
  const titles = Object.values(labels.item)
  titles.forEach((text, i) =>
    cell(sheet, 12, i + 1, text, { bg: "DDD9C3", align: "center" })
  )
  let r = 13
  if (!plan.items.length)
    cell(sheet, r++, 1, labels.emptyItems, { align: "center" }, 8)
  for (const { number, category, items } of groupItems(plan.items)) {
    const start = r
    const count = items.reduce((sum, item) => sum + item.rows.length, 0)
    cell(sheet, r, 1, number + ". " + (category || "구분 미지정"), {}, 1, count)
    for (const item of items) {
      cell(sheet, r, 2, item.name, {}, 1, item.rows.length)
      for (const detail of item.rows)
        writeDetail(sheet, r++, detail, amounts.itemAmounts[detail.id])
    }
    const bg = "EEECE1"
    cell(sheet, r, 1, labels.categorySubtotal, { bg, align: "center" }, 2)
    for (const col of [3, 4, 5, 6, 8]) cell(sheet, r, col, null, { bg })
    cell(
      sheet,
      r,
      7,
      {
        formula: `SUM(G${start}:G${r - 1})`,
        result: amounts.categorySubtotals[number - 1].amount,
      },
      { ...money, bg }
    )
    r++
  }
  return r
}

function writeConditions(sheet: Worksheet, quote: QuoteFormValues) {
  cell(
    sheet,
    2,
    10,
    "계산 조건 · 인쇄 제외",
    { size: 10, bold: true, align: "center", bg: "EEF0FA" },
    2
  )
  const settings = [
    [labels.editor.managementRate, quote.managementRate],
    [labels.editor.profitRate, quote.profitRate],
    [labels.editor.roundingUnit, quote.roundingUnit ?? 1],
  ] as const
  for (const [i, [label, value]] of settings.entries()) {
    const unit = i === 2
    const row = [3, 5, 6][i]
    cell(sheet, row, 10, label, { size: 10 })
    const input = cell(sheet, row, 11, value, {
      ...right,
      size: 10,
      format: unit ? '#,##0" 원"' : "0.00%",
      bg: "EEEFFE",
      bold: true,
    })
    input.dataValidation = {
      type: unit ? "whole" : "decimal",
      operator: unit ? "greaterThanOrEqual" : "between",
      formulae: unit ? [1] : [0, 0.9999],
      showErrorMessage: true,
      error: unit
        ? "1원 이상의 정수를 입력해 주세요."
        : "0% 이상 100% 미만으로 입력해 주세요.",
    }
  }
}

function writeSummary(
  sheet: Worksheet,
  quote: QuoteFormValues,
  amounts: Calculation,
  r: number
) {
  const fee = r + 1,
    profit = r + 2,
    total = r + 3
  const unit = "MAX(1,$K$6)"
  const { formula: explain } = labels
  const hasFee = !!quote.managementRate
  const percent = (rate: number | null) =>
    Number(((rate ?? 0) * 100).toFixed(2)) + "%"
  // 소계 행만 합산합니다. 구분 이름은 번호로 시작하며 내역 입력값은 참조하지 않습니다.
  // 마지막 내림 직전까지 수량·일수 각 2자리와 두 비율 각 4자리를 보존합니다.
  const lines = [
    [
      labels.subtotal,
      explain.subtotal,
      `SUMIF(A13:A${r - 1},"${labels.categorySubtotal}",G13:G${r - 1})`,
      amounts.subtotal,
      "C6D9F1",
    ],
    [
      {
        formula: `IF($K$3=0,"","${labels.managementFee}")`,
        result: hasFee ? labels.managementFee : "",
      },
      {
        formula: 'IF($K$3=0,"","합계의 "&ROUND($K$3*100,2)&"%")',
        result: hasFee
          ? explain.managementFee(percent(quote.managementRate))
          : "",
      },
      `G${r}*$K$3`,
      amounts.managementFee,
      "D7E4BD",
    ],
    [
      labels.profit,
      {
        formula:
          'IF($K$3=0,"합계의 ","(합계 + 관리비)의 ")&ROUND($K$5*100,2)&"%"',
        result: explain.profit(percent(quote.profitRate), hasFee),
      },
      `SUM(G${r}:G${fee})*$K$5`,
      amounts.profit,
      "D7E4BD",
    ],
    [
      labels.total,
      {
        formula: `IF($K$3=0,"${explain.totalWithoutFee}","${explain.total}")`,
        result: hasFee ? explain.total : explain.totalWithoutFee,
      },
      `ROUNDDOWN(ROUND(SUM(G${r}:G${profit}),12)/${unit},0)*${unit}`,
      amounts.total,
      "FCD5B5",
    ],
  ] as const
  // 0%일 때 인쇄용 행은 접되, 파일에서 비율을 바꾼 경우 계산 영역에서 금액도 확인할 수 있습니다.
  sheet.getRow(fee).hidden = !hasFee
  cell(sheet, 8, 10, labels.managementFee, { size: 10 })
  cell(
    sheet,
    8,
    11,
    { formula: "G" + fee, result: amounts.managementFee },
    { ...money, size: 10 }
  )
  for (const [i, [label, note, formula, result, bg]] of lines.entries()) {
    const row = r + i
    cell(sheet, row, 1, label, { bg, align: "center" }, 2)
    cell(sheet, row, 3, note, { bg })
    for (const col of [4, 5, 6]) cell(sheet, row, col, null, { bg })
    cell(
      sheet,
      row,
      7,
      { formula, result },
      { ...right, bg, format: row === fee ? "#,##0;-#,##0;;@" : won }
    )
    cell(sheet, row, 8, row === total ? labels.vatExcluded : null, {
      bg,
      align: "center",
    })
  }
  cell(
    sheet,
    7,
    2,
    { formula: "G" + total, result: amounts.total },
    { ...money, size: 10, bold: true }
  )
  if (quote.notice) cell(sheet, total + 1, 1, quote.notice, {}, 8).border = {}
  sheet.pageSetup.printArea = "A1:H" + (total + (quote.notice ? 2 : 1))
}

export async function renderQuoteExcel(
  quote: QuoteFormValues,
  supplier: Supplier,
  documentNumber: string | null,
  images: SupplierImages = noImages
) {
  const book = new Workbook()
  book.calcProperties.fullCalcOnLoad = true
  const addImages = addPictures(book, images)
  const names = excelSheetNames(quote.plans.map((plan) => plan.name))
  for (const [i, plan] of quote.plans.entries()) {
    const sheet = book.addWorksheet(names[i])
    setupSheet(sheet)
    writeHeader(
      sheet,
      quote,
      plan.name,
      supplier,
      documentNumber,
      !!images.seal
    )
    writeConditions(sheet, quote)
    const amounts = calculatePlan(plan.items, quote)
    writeSummary(sheet, quote, amounts, writeItems(sheet, plan, amounts))
    addImages(sheet)
  }
  return book.xlsx.writeBuffer()
}
