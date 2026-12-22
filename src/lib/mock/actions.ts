"use server"

import { quoteLabels } from "@/lib/quote/labels"
import { parsePreviewId } from "@/lib/quote/list"
import type {
  PublishResult,
  QuoteFormValues,
  SaveResult,
} from "@/lib/quote/types"
import { supplierSchema, type Supplier } from "@/lib/validations/quote"

import { mockQuotes } from "./quotes"

// Phase 1 화면 시연용입니다. 실제 저장이나 발행 없이 같은 예시에 같은 결과를 반환합니다.
const failed = { ok: false, reason: "failed" } as const
const issueCodes = new Map([
  ["new", "03"],
  ["draft", "04"],
  ["restorable", "05"],
  ["long", "06"],
])

function findExample(id: string) {
  if (id === "save-failed") return undefined
  const preview = parsePreviewId(id)
  const quote = mockQuotes.find(
    (entry) => entry.id === (preview?.sourceId ?? id)
  )
  if (quote) return { quote, preview }
}

// 새 견적의 빈칸과 편집 중 추가한 빈 안·행에 보여 줄 팝업 예시입니다.
// 실제 저장·발행 검사와 문서번호 부여는 이후 단계에서 연결합니다.
function exampleFields(
  id: string,
  values: QuoteFormValues,
  publish: boolean
): SaveResult {
  const fields = []
  if (id === "new") {
    if (!values.title.trim())
      fields.push({ path: "title", label: quoteLabels.title })
    if (!values.clientName.trim())
      fields.push({ path: "clientName", label: quoteLabels.clientName })
  }
  if (publish) {
    for (const [i, plan] of values.plans.entries()) {
      const path = `plans.${i}.items`
      if (!plan.items.length) fields.push({ path, label: `${plan.name} 품목` })
      for (const [j, item] of plan.items.entries()) {
        if (!item.name.trim()) {
          fields.push({
            path: `${path}.${j}.name`,
            label: `${plan.name} ${j + 1}행 ${quoteLabels.item.name}`,
          })
        }
      }
    }
  }
  return fields.length ? { ok: false, reason: "missing", fields } : { ok: true }
}

export async function mockSaveQuote(
  id: string,
  values: QuoteFormValues
): Promise<SaveResult> {
  const example = findExample(id)
  if (!example) return failed
  return exampleFields(example.quote.id, values, false)
}

export async function mockPublishQuote(
  id: string,
  values: QuoteFormValues
): Promise<PublishResult> {
  const example = findExample(id)
  if (!example) return failed
  const { quote, preview } = example
  const result = exampleFields(quote.id, values, true)
  if (!result.ok) return result
  if (!preview && quote.documentNumber && quote.shareToken) {
    return {
      ok: true,
      documentNumber: quote.documentNumber,
      shareToken: quote.shareToken,
    }
  }
  // 기존 예시 여섯 건 다음 순번부터 이 탭에서 생성한 미리보기에 사용합니다.
  const code = preview
    ? String(preview.sequence + 6).padStart(2, "0")
    : issueCodes.get(id)
  if (!code) return failed
  return {
    ok: true,
    documentNumber: `S-miles : 20261222_${code}`,
    shareToken: preview
      ? preview.uuid.replaceAll("-", "").padEnd(48, "0")
      : code.repeat(24),
  }
}

export async function mockUnpublishQuote(id: string): Promise<SaveResult> {
  return findExample(id) ? { ok: true } : failed
}

export async function mockSaveSupplier(
  supplier: Supplier
): Promise<SaveResult> {
  return supplierSchema.safeParse(supplier).success ? { ok: true } : failed
}
