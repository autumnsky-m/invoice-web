import {
  quoteSchema,
  type QuoteFormValues,
  type Supplier,
} from "@/lib/validations/quote"

import { calculatePlan } from "./calculate"
import { isValidContinuation } from "./groups"
import { quoteLabels } from "./labels"
import { numericError } from "./numbers"
import type { QuoteCheck, QuoteFieldIssue } from "./types"

const requiredText = ["title", "clientName", "issueDate"] as const
const requiredNumbers = [
  "validDays",
  "managementRate",
  "profitRate",
  "roundingUnit",
] as const
const itemNumbers = ["quantity", "days", "unitPrice"] as const

export function overviewTextError(
  name: (typeof requiredText)[number],
  value: string
) {
  if (!value.trim()) return "값을 입력해 주세요."
  if (
    name === "issueDate" &&
    !quoteSchema.shape.issueDate.safeParse(value).success
  )
    return "올바른 작성일을 네 자리 연도로 입력해 주세요."
}

export function checkForSave(values: QuoteFormValues): QuoteCheck {
  return checkQuote(values)
}

// 작성 중인 견적은 빈 행사명과 광고주 등도 허용하되 잘못된 숫자로 파일을 만들지 않습니다.
export function checkForExport(values: QuoteFormValues): QuoteCheck {
  const result = checkForSave(values)
  if (result.ok) return result
  const fields = result.fields.filter(
    ({ message, path }) =>
      message || path === "managementRate" || path === "profitRate"
  )
  return fields.length ? { ...result, fields } : { ok: true }
}

export function checkForPublish(
  values: QuoteFormValues,
  supplier: Supplier
): QuoteCheck {
  return checkQuote(values, supplier)
}

function checkQuote(values: QuoteFormValues, supplier?: Supplier): QuoteCheck {
  const fields: QuoteFieldIssue[] = []
  for (const path of requiredText) {
    const value = values[path]
    const message = overviewTextError(path, value)
    if (message) {
      const label = quoteLabels[path]
      fields.push(value.trim() ? { path, label, message } : { path, label })
    }
  }

  for (const path of requiredNumbers) {
    const value = values[path]
    const message = numericError(path, value)
    if (!message) continue
    const label = quoteLabels.editor[path]
    fields.push(value === null ? { path, label } : { path, label, message })
  }

  for (const [i, plan] of values.plans.entries()) {
    const path = `plans.${i}.items`
    if (supplier && !plan.items.length)
      fields.push({ path, label: `${plan.name} 품목` })

    const { error, overflow } = calculatePlan(plan.items, values)
    let number = 0
    let detail = 0
    for (const [j, item] of plan.items.entries()) {
      if (!item.continuesItem) {
        number++
        detail = 0
      }
      detail++
      const grouped = item.continuesItem || plan.items[j + 1]?.continuesItem
      const heading = `${plan.name} ${number}행`
      const row = grouped ? `${heading} 내역 ${detail}` : heading
      if (!isValidContinuation(plan.items, j)) {
        fields.push({
          path,
          label: plan.name,
          message: "연결할 내역의 구분과 항목을 확인해 주세요.",
        })
      }
      if (supplier && !item.continuesItem) {
        for (const key of ["category", "name"] as const) {
          if (!item[key].trim())
            fields.push({
              path: `${path}.${j}.${key}`,
              label: `${heading} ${quoteLabels.item[key]}`,
            })
        }
      }
      for (const key of itemNumbers) {
        const message = numericError(key, item[key])
        if (!message) continue
        fields.push({
          path: `${path}.${j}.${key}`,
          label: `${row} ${quoteLabels.item[key]}`,
          message,
        })
      }
      const manualError = numericError(
        "manualAmount",
        item.manualAmount ?? null
      )
      if (manualError)
        fields.push({
          path: `${path}.${j}.manualAmount`,
          label: `${row} ${quoteLabels.item.amount}`,
          message: manualError,
        })
      // 자동 계산 금액이 한도를 초과하면 해당 내역의 수량부터 확인합니다.
      if (overflow?.itemIds.has(item.id)) {
        fields.push({
          path: `${path}.${j}.quantity`,
          label: `${row} ${quoteLabels.item.amount}`,
          message: error,
        })
      }
    }

    if (overflow && !overflow.itemIds.size) {
      fields.push({
        path,
        label: `${plan.name} ${quoteLabels.subtotal}`,
        message: error,
      })
    }
  }

  if (supplier && !supplier.companyName.trim())
    fields.push({
      path: "supplier.companyName",
      label: `공급자 ${quoteLabels.supplier.companyName}`,
    })

  if (!fields.length) return { ok: true }
  return {
    ok: false,
    reason: fields.some((field) => field.message) ? "invalid" : "missing",
    fields,
  }
}
