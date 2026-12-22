import { describe, expect, it } from "vitest"

import { createPreviewId, resolvePreviewId, toQuoteListRow } from "./list"

const item = {
  id: "item",
  category: "제작",
  name: "배너",
  description: "",
  quantity: 2,
  days: 1.5,
  unitPrice: 100,
  excluded: false,
  note: "",
  position: 0,
}
const quote = {
  id: "sample",
  title: "예시 행사",
  clientName: "예시 기관",
  status: "published" as const,
  documentNumber: "S-miles : 20261222_01",
  issueDate: "2026-12-22",
  eventPeriod: "",
  venue: "",
  paymentTerms: "",
  notice: "",
  validDays: 7,
  managementRate: 0.1,
  profitRate: 0.1,
  roundingUnit: 10,
  plans: [
    { id: "a", name: "1안", position: 0, items: [item] },
    {
      id: "b",
      name: "2안",
      position: 1,
      items: [{ ...item, id: "other", days: 5 }],
    },
  ],
}

describe("견적 목록", () => {
  it("첫 안의 계산 조건을 적용한 총계를 포함해 일곱 값만 전달한다", () => {
    expect(toQuoteListRow(quote)).toStrictEqual({
      id: "sample",
      title: "예시 행사",
      clientName: "예시 기관",
      status: "published",
      documentNumber: "S-miles : 20261222_01",
      total: 360,
      issueDate: "2026-12-22",
    })
  })

  it("빈 행사명과 없는 문서번호를 그대로 두고 빈 첫 안은 0원으로 표시한다", () => {
    const row = toQuoteListRow({
      ...quote,
      status: "draft",
      title: "",
      documentNumber: null,
      plans: [{ ...quote.plans[0], items: [] }, quote.plans[1]],
    })
    expect(row).toMatchObject({ title: "", documentNumber: null, total: 0 })
  })
})

describe("견적 미리보기 주소", () => {
  it.each(["new", "save-failed", "published"])(
    "%s에서 다시 복제해도 최초 예시 ID에 새 순번과 UUID만 붙인다",
    (source) => {
      const first = createPreviewId(source, 1)
      const second = createPreviewId(first, 2)
      expect(resolvePreviewId(first)).toBe(source)
      expect(resolvePreviewId(second)).toBe(source)
      expect(second.startsWith(`${source}~2-`)).toBe(true)
      expect(second.slice(-36)).not.toBe(first.slice(-36))
    }
  )

  it("원본 ID와 순번 또는 UUID가 잘못된 주소는 미리보기로 취급하지 않는다", () => {
    const uuid = crypto.randomUUID()
    for (const id of [
      "draft",
      `draft~0-${uuid}`,
      `draft~01-${uuid}`,
      `draft~1-${uuid}~2-${uuid}`,
      `~1-${uuid}`,
      "new~1-invalid",
    ]) {
      expect(resolvePreviewId(id)).toBeNull()
    }
  })
})
