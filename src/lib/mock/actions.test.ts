import { assert, describe, expect, it } from "vitest"

import { createPreviewId } from "@/lib/quote/list"
import type { QuoteFormValues, SaveResult } from "@/lib/quote/types"

import { mockPublishQuote, mockSaveQuote, mockUnpublishQuote } from "./actions"
import { getRestorableValues, mockQuotes } from "./quotes"

function example(id: string) {
  const quote = mockQuotes.find((entry) => entry.id === id)
  assert.isDefined(quote)
  return quote
}

function missing(result: SaveResult) {
  assert(!result.ok && result.reason === "missing")
  return result.fields
}

describe("견적 저장·발행 화면 예시", () => {
  it("새 견적 저장은 행사명과 광고주만 안내하고 채운 칸을 목록에서 뺀다", async () => {
    const empty = example("new")
    expect(missing(await mockSaveQuote("new", empty))).toEqual([
      { path: "title", label: "행사명" },
      { path: "clientName", label: "광고주" },
    ])
    const changed = { ...empty, title: "예시 행사", clientName: " " }
    expect(missing(await mockSaveQuote("new", changed))).toEqual([
      { path: "clientName", label: "광고주" },
    ])
    const filled = { ...changed, clientName: "예시 기관" }
    expect(await mockSaveQuote("new", filled)).toEqual({ ok: true })
    expect(empty.title).toBe("")
    expect(empty.clientName).toBe("")
  })

  it("새 견적 발행은 품목이 없는 경우와 첫 항목이 빈 경우를 구분한다", async () => {
    const empty = example("new")
    expect(
      missing(await mockPublishQuote("new", empty)).map(({ path }) => path)
    ).toEqual(["title", "clientName", "plans.0.items"])
    const filled = example("restorable")
    const plan = filled.plans[0]
    const pending = {
      ...filled,
      plans: [{ ...plan, items: [{ ...plan.items[0], name: " " }] }],
    }
    expect(missing(await mockPublishQuote("new", pending))).toEqual([
      { path: "plans.0.items.0.name", label: "1안 1행 항목" },
    ])
    expect((await mockPublishQuote("new", filled)).ok).toBe(true)
  })

  it("발행 안내에 안 이름과 비어 있는 행을 화면 순서대로 표시한다", async () => {
    const draft = example("draft")
    const [first, second] = draft.plans
    const edited = {
      ...draft,
      plans: [
        {
          ...first,
          name: "기본안",
          items: [first.items[0], { ...first.items[1], name: "" }],
        },
        { ...second, items: [] },
      ],
    }
    expect(await mockSaveQuote(draft.id, edited)).toEqual({ ok: true })
    expect(missing(await mockPublishQuote(draft.id, edited))).toEqual([
      { path: "plans.0.items.1.name", label: "기본안 2행 항목" },
      { path: "plans.1.items", label: "2안 품목" },
    ])
  })

  it.each(["save-failed", "unknown"])(
    "%s 예시는 모든 요청이 실패한다",
    async (id) => {
      const values = example("draft")
      const failed = { ok: false, reason: "failed" }
      expect(await mockSaveQuote(id, values)).toEqual(failed)
      expect(await mockPublishQuote(id, values)).toEqual(failed)
      expect(await mockUnpublishQuote(id)).toEqual(failed)
    }
  )

  it("발행 취소 후 재발행해도 같은 번호와 링크를 사용한다", async () => {
    for (const id of [
      "draft",
      "published",
      "cancelled",
      "long",
      "restorable",
    ]) {
      const quote = example(id)
      const first = await mockPublishQuote(id, quote)
      expect(first.ok).toBe(true)
      expect(first.documentNumber).toMatch(/^S-miles : \d{8}_\d{2}$/)
      expect(/^[0-9a-f]{48}$/.test(first.shareToken ?? "")).toBe(true)
      if (quote.documentNumber) {
        expect(first.documentNumber).toBe(quote.documentNumber)
        expect(first.shareToken === quote.shareToken).toBe(true)
      }
      expect(await mockUnpublishQuote(id)).toEqual({ ok: true })
      const second = await mockPublishQuote(id, quote)
      expect(second.documentNumber).toBe(first.documentNumber)
      expect(second.shareToken === first.shareToken).toBe(true)
    }
  })

  it("복구 예시에만 원본과 다른 행사명과 품목을 제공한다", () => {
    const saved: QuoteFormValues = example("restorable")
    const restored = getRestorableValues("restorable", saved)
    assert.isNotNull(restored)
    expect(restored.title).not.toBe(saved.title)
    expect(restored.plans[0].items).toHaveLength(2)
    expect(saved.plans[0].items).toHaveLength(1)
    expect(getRestorableValues("draft", saved)).toBeNull()
    expect(
      getRestorableValues(createPreviewId("restorable", 1), saved)
    ).toBeNull()
  })
})

describe("새 견적과 복제본의 미리보기", () => {
  it("새 견적에는 원래 예시의 누락 안내를 적용한다", async () => {
    const id = createPreviewId("new", 1)
    const empty = example("new")
    expect(await mockSaveQuote(id, empty)).toEqual(
      await mockSaveQuote("new", empty)
    )
    expect(
      missing(await mockPublishQuote(id, empty)).map(({ path }) => path)
    ).toEqual(["title", "clientName", "plans.0.items"])
    expect((await mockPublishQuote(id, example("draft"))).ok).toBe(true)
  })

  it("저장 실패 예시의 복제본은 저장하고 발행할 수 있다", async () => {
    const id = createPreviewId("save-failed", 94)
    const values = example("save-failed")
    expect(await mockSaveQuote(id, values)).toEqual({ ok: true })
    expect((await mockPublishQuote(id, values)).documentNumber).toBe(
      "S-miles : 20261222_100"
    )
  })

  it.each(["published", "cancelled"])(
    "%s의 복제본마다 새 번호와 링크를 쓰고 재발행할 때는 유지한다",
    async (source) => {
      const values = example(source)
      const id = createPreviewId(source, 1)
      const first = await mockPublishQuote(id, values)
      const second = await mockPublishQuote(createPreviewId(id, 2), values)
      expect(first.documentNumber).toBe("S-miles : 20261222_07")
      expect(second.documentNumber).toBe("S-miles : 20261222_08")
      expect(/^[0-9a-f]{48}$/.test(first.shareToken ?? "")).toBe(true)
      expect(
        new Set([values.shareToken, first.shareToken, second.shareToken]).size
      ).toBe(3)
      expect(await mockUnpublishQuote(id)).toEqual({ ok: true })
      const reissued = await mockPublishQuote(id, values)
      expect(reissued.documentNumber).toBe(first.documentNumber)
      expect(reissued.shareToken === first.shareToken).toBe(true)
    }
  )

  it("원본을 찾을 수 없거나 미리보기 주소가 잘못된 요청은 실패한다", async () => {
    const values = example("draft")
    for (const id of [createPreviewId("unknown", 1), "draft~1-invalid"]) {
      expect((await mockSaveQuote(id, values)).ok).toBe(false)
      expect((await mockPublishQuote(id, values)).ok).toBe(false)
      expect((await mockUnpublishQuote(id)).ok).toBe(false)
    }
  })
})
