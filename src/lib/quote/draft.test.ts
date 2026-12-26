import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"

import { quoteFormSchema } from "@/lib/validations/quote"

import { getQuoteRecovery, quoteDraftKey, quoteDraftSchema } from "./draft"

const id = randomUUID()
const updatedAt = "2026-12-22T15:00:00.000Z"
const item = {
  id: randomUUID(),
  category: "인력",
  name: "운영",
  description: "오전",
  quantity: 0,
  days: null,
  unitPrice: 50000,
  note: "",
  excluded: false,
  position: 0,
}
const plan = {
  id: randomUUID(),
  name: "현장 운영안",
  position: 0,
  items: [item],
}
const saved = quoteFormSchema.parse({
  title: "가상 행사",
  clientName: "예시 기관",
  eventPeriod: "",
  venue: "",
  paymentTerms: "",
  issueDate: "2026-12-23",
  validDays: 7,
  notice: "",
  managementRate: 0,
  profitRate: 0.1,
  roundingUnit: 1,
  columnWidths: null,
  plans: [plan],
})
const draft = quoteDraftSchema.parse({
  quoteId: id,
  revision: randomUUID(),
  updatedAt,
  values: { ...saved, title: "수정 중" },
})

describe("브라우저 견적 복구", () => {
  it("기존 행과 직접 입력한 세부 내역을 복구하며 끊어진 연결은 거절한다", () => {
    const detail = {
      ...item,
      id: randomUUID(),
      position: 1,
      continuesItem: true,
      manualAmount: 0,
    }
    const savedDraft = {
      ...draft,
      values: { ...saved, plans: [{ ...plan, items: [item, detail] }] },
    }
    const restored = quoteDraftSchema.parse(
      JSON.parse(JSON.stringify(savedDraft))
    )
    expect(
      getQuoteRecovery(restored, id, "draft", saved, updatedAt)?.values.plans[0]
        .items
    ).toEqual([item, detail])
    expect(
      quoteDraftSchema.safeParse({
        ...draft,
        values: { ...saved, plans: [{ ...plan, items: [detail] }] },
      }).success
    ).toBe(false)
  })
  it("견적마다 키가 다르고 다른 견적의 복구본을 사용하지 않는다", () => {
    const other = randomUUID()
    expect(quoteDraftKey(id)).not.toBe(quoteDraftKey(other))
    expect(getQuoteRecovery(draft, other, "draft", saved, updatedAt)).toBeNull()
  })

  it("빈 필수 칸, 범위를 벗어난 값, 0과 미입력을 그대로 보관한다", () => {
    const values = {
      ...saved,
      title: "",
      issueDate: "",
      validDays: null,
      profitRate: -1,
    }
    const parsed = quoteDraftSchema.parse({ ...draft, values })
    expect(
      getQuoteRecovery(parsed, id, "draft", saved, updatedAt)
    ).toMatchObject({
      values,
      serverChanged: false,
    })
  })

  it("공급자·별칭·공유 정보는 복구 내용에서 제외하고 값이 같으면 표시하지 않는다", () => {
    const parsed = quoteDraftSchema.parse({
      ...draft,
      values: {
        ...Object.fromEntries(Object.entries(saved).reverse()),
        supplier: { companyName: "가상" },
        alias: "별칭",
        shareToken: "비공개",
      },
    })
    expect(parsed.values).toStrictEqual(saved)
    expect(
      getQuoteRecovery(parsed, id, "draft", saved, "2026-12-23T02:00:00.000Z")
    ).toBeNull()
  })

  it("품목 값이나 안의 순서만 바뀌어도 복구 대상으로 구별한다", () => {
    const second = {
      ...plan,
      id: randomUUID(),
      name: "두 번째 안",
      items: [],
      position: 1,
    }
    const values = { ...saved, plans: [plan, second] }
    for (const plans of [
      [{ ...plan, items: [{ ...item, note: "수정" }] }, second],
      [
        { ...second, position: 0 },
        { ...plan, position: 1 },
      ],
    ]) {
      const parsed = quoteDraftSchema.parse({
        ...draft,
        values: { ...values, plans },
      })
      expect(
        getQuoteRecovery(parsed, id, "draft", values, updatedAt)?.values.plans
      ).toEqual(plans)
    }
  })

  it("발행 상태에서 버전이 같거나 보관 내용이 없으면 복구하지 않는다", () => {
    expect(
      getQuoteRecovery(draft, id, "published", saved, updatedAt)
    ).toBeNull()
    expect(
      getQuoteRecovery(undefined, id, "draft", saved, updatedAt)
    ).toBeNull()
  })

  it("작성 중에 다른 회원이 발행해도 남은 입력은 꺼낼 수 있다", () => {
    expect(
      getQuoteRecovery(
        draft,
        id,
        "published",
        saved,
        "2026-12-23T04:00:00.000Z"
      )
    ).toMatchObject({ values: draft.values, serverChanged: true })
  })

  it("저장된 견적의 수정 시각이 바뀌면 덮어쓰기 확인이 필요하다", () => {
    expect(
      getQuoteRecovery(draft, id, "draft", saved, "2026-12-23T04:00:00.000Z")
    ).toMatchObject({
      values: draft.values,
      serverChanged: true,
    })
  })

  it.each(["10000-01-01", "2026-02-29", ""])(
    "작성일이 '%s'이면 복구 후 수정할 수 있게 입력란을 연다",
    (issueDate) => {
      const parsed = quoteDraftSchema.parse({
        ...draft,
        values: { ...draft.values, issueDate },
      })
      expect(
        getQuoteRecovery(parsed, id, "draft", saved, updatedAt)?.editOverview
      ).toBe(true)
    }
  )

  it("구조가 깨졌거나 안과 품목의 식별자가 중복되면 거절한다", () => {
    for (const input of [
      null,
      {},
      { ...draft, updatedAt: "잘못된 시각" },
      { ...draft, values: { ...saved, plans: [] } },
      { ...draft, values: { ...saved, plans: [plan, { ...plan, items: [] }] } },
      {
        ...draft,
        values: { ...saved, plans: [{ ...plan, items: [item, item] }] },
      },
      {
        ...draft,
        values: { ...saved, plans: [{ ...plan, id: "잘못된 식별자" }] },
      },
    ]) {
      expect(quoteDraftSchema.safeParse(input).success).toBe(false)
    }
  })
})
