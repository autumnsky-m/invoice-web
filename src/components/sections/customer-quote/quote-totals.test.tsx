import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { QuoteTotals } from "./quote-totals"

const amounts = {
  categorySubtotals: [],
  subtotal: 0,
  managementFee: 0,
  profit: 0,
  total: 0,
}

function emptyTotal(managementRate: number) {
  const quote = { managementRate, profitRate: 0.1, notice: "" }
  return renderToStaticMarkup(<QuoteTotals quote={quote} amounts={amounts} />)
}

describe("고객 견적서의 관리비", () => {
  it("관리비율이 0%면 관리비 행과 계산식에서 관리비를 생략한다", () => {
    expect(emptyTotal(0)).not.toContain("관리비")
    expect(emptyTotal(0)).toContain("합계의 10%")
  })
  it("관리비율이 설정돼 있으면 합계가 0원이어도 비율을 표시한다", () => {
    expect(emptyTotal(0.05)).toContain("합계의 5%")
    expect(emptyTotal(0.05)).toContain("합계 + 관리비 + 기업이윤")
  })
})
