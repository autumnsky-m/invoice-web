type NumericField =
  | "managementRate"
  | "profitRate"
  | "roundingUnit"
  | "validDays"
  | "quantity"
  | "days"
  | "unitPrice"
  | "manualAmount"

// 수량과 일수는 0.01, 비율은 0.01% 단위입니다. 10.25%의 폼 값은 0.1025입니다.
export const quantityScale = 100
export const rateScale = 10_000

export function numericError(
  name: NumericField,
  value: number | null
): string | undefined {
  const quantity = name === "quantity" || name === "days"
  const rate = name === "managementRate" || name === "profitRate"
  if (value === null) {
    return quantity || name === "unitPrice" || name === "manualAmount"
      ? undefined
      : "값을 입력해 주세요."
  }
  if (!Number.isFinite(value)) return "숫자를 입력해 주세요."
  if (value < 0) return "0 이상으로 입력해 주세요."
  if (rate && value >= 1) return "100% 미만으로 입력해 주세요."
  if (name === "roundingUnit" && value < 1) return "1원 이상으로 입력해 주세요."

  const scale = rate ? rateScale : quantity ? quantityScale : 1
  const scaled = value * scale
  if (!Number.isSafeInteger(Math.round(scaled))) return "입력값이 너무 큽니다."
  if (scale === 1 && !Number.isInteger(value)) return "정수로 입력해 주세요."
  const exceedsPrecision = rate
    ? Math.abs(scaled - Math.round(scaled)) >
      Number.EPSILON * Math.abs(scaled) * 2
    : Math.round(scaled) / scale !== value
  if (exceedsPrecision) {
    return "소수 둘째 자리까지 입력해 주세요."
  }
}
