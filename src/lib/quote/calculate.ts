import { groupItems } from "@/lib/quote/groups"
import { numericError, quantityScale, rateScale } from "@/lib/quote/numbers"
import type { PlanAmounts } from "@/lib/quote/types"
import type { QuoteItem } from "@/lib/validations/quote"

export type CalculationConditions = {
  managementRate: number | null
  profitRate: number | null
  roundingUnit: number | null
}

export type Calculation = PlanAmounts & {
  automaticAmounts: Record<string, number | null>
  invalidCategories: Set<string>
  overflow: { itemIds: Set<string> } | null
  error?: string
}

const itemScale = BigInt(quantityScale * quantityScale)
const rateUnit = BigInt(rateScale)
const feeScale = itemScale * rateUnit
const profitScale = feeScale * rateUnit

// 검사를 통과한 0.01 단위 값의 부동소수점 표현 오차만 없앱니다.
function scaled(value: number, scale: number) {
  return BigInt(Math.round(value * scale))
}

// 원 미만 반올림은 표시할 때만 합니다.
function won(value: bigint, scale: bigint) {
  return Number((value + scale / BigInt(2)) / scale)
}

export function calculatePlan(
  items: QuoteItem[],
  conditions: CalculationConditions
): Calculation {
  const { managementRate, profitRate, roundingUnit } = conditions
  const itemAmounts: PlanAmounts["itemAmounts"] = {}
  const categorySubtotals: PlanAmounts["categorySubtotals"] = []
  const automaticAmounts: Calculation["automaticAmounts"] = {}
  const invalidCategories = new Set<string>()
  const overflowItemIds = new Set<string>()
  let subtotal = BigInt(0)
  let error: string | undefined

  for (const { category, rows } of groupItems(items)) {
    let sum = BigInt(0)
    for (const {
      id,
      excluded,
      quantity,
      days,
      unitPrice,
      manualAmount,
    } of rows) {
      if (
        numericError("quantity", quantity) ||
        numericError("days", days) ||
        numericError("unitPrice", unitPrice) ||
        numericError("manualAmount", manualAmount ?? null)
      ) {
        invalidCategories.add(category)
        error = "표시된 품목의 숫자를 확인해 주세요."
        itemAmounts[id] = null
      } else if (excluded) {
        itemAmounts[id] = 0
      } else {
        const automatic =
          quantity === null || days === null
            ? null
            : scaled(quantity, quantityScale) *
              scaled(days, quantityScale) *
              BigInt(unitPrice ?? 0)
        if (manualAmount != null) {
          // 직접 입력한 0원도 유지하고 비교용 자동 금액은 합산하지 않습니다.
          const preview = automatic === null ? null : won(automatic, itemScale)
          automaticAmounts[id] = Number.isSafeInteger(preview) ? preview : null
        }
        const amount =
          manualAmount == null ? automatic : BigInt(manualAmount) * itemScale
        if (amount === null) {
          itemAmounts[id] = null
          continue
        }
        sum += amount
        itemAmounts[id] = won(amount, itemScale)
        if (!Number.isSafeInteger(itemAmounts[id])) {
          itemAmounts[id] = null
          overflowItemIds.add(id)
        }
      }
    }
    subtotal += sum
    const amount = won(sum, itemScale)
    if (!Number.isSafeInteger(amount)) {
      invalidCategories.add(category)
      error = "금액이 너무 큽니다. 수량과 단가를 확인해 주세요."
    }
    categorySubtotals.push({ category, amount })
  }

  const invalidRates =
    numericError("managementRate", managementRate) ||
    numericError("profitRate", profitRate)
  const invalidUnit =
    roundingUnit !== null && numericError("roundingUnit", roundingUnit)
  if (invalidRates || invalidUnit)
    error = "행사 개요의 계산 조건을 확인해 주세요."
  const fee =
    subtotal * scaled(invalidRates ? 0 : (managementRate ?? 0), rateScale)
  const base = subtotal * rateUnit + fee
  const profit = base * scaled(invalidRates ? 0 : (profitRate ?? 0), rateScale)
  const unit = BigInt(invalidUnit ? 1 : (roundingUnit ?? 1))
  // 모든 중간값은 정수로 유지하고 최종 금액에만 절사 단위를 적용합니다.
  const total = Number(
    ((base * rateUnit + profit) / (profitScale * unit)) * unit
  )
  const displayedSubtotal = won(subtotal, itemScale)
  const overflow =
    !Number.isSafeInteger(total) || !Number.isSafeInteger(displayedSubtotal)
  if (overflow) error = "금액이 너무 큽니다. 수량과 단가를 확인해 주세요."
  return {
    itemAmounts,
    automaticAmounts,
    categorySubtotals,
    invalidCategories,
    overflow: overflow ? { itemIds: overflowItemIds } : null,
    error,
    subtotal: displayedSubtotal,
    managementFee: won(fee, feeScale),
    profit: won(profit, profitScale),
    total,
  }
}
