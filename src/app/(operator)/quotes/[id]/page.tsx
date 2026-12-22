import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { QuoteEditor } from "@/components/sections/quote-editor/quote-editor"
import {
  mockPublishQuote,
  mockSaveQuote,
  mockUnpublishQuote,
} from "@/lib/mock/actions"
import { getRestorableValues, mockQuotes } from "@/lib/mock/quotes"
import { mockSupplier } from "@/lib/mock/supplier"
import { normalizeItems } from "@/lib/quote/groups"
import { resolvePreviewId } from "@/lib/quote/list"
import type { QuoteFormValues } from "@/lib/quote/types"

export const metadata: Metadata = {
  title: "견적 작성",
}

export default async function QuoteEditorPage({
  params,
}: PageProps<"/quotes/[id]">) {
  const { id } = await params
  const sourceId = resolvePreviewId(id)
  const quote = mockQuotes.find((item) => item.id === (sourceId ?? id))
  if (!quote) notFound()

  const defaultValues: QuoteFormValues = {
    plans: quote.plans.map((plan) => ({
      ...plan,
      items: normalizeItems(plan.items),
    })),
    title: quote.title,
    clientName: quote.clientName,
    eventPeriod: quote.eventPeriod,
    venue: quote.venue,
    paymentTerms: quote.paymentTerms,
    issueDate: quote.issueDate,
    validDays: quote.validDays,
    notice: quote.notice,
    managementRate: quote.managementRate,
    profitRate: quote.profitRate,
    roundingUnit: quote.roundingUnit,
  }

  // 미리보기는 원본의 발행 정보와 임시저장 안내를 물려받지 않습니다.
  return (
    <QuoteEditor
      key={id}
      id={id}
      status={sourceId ? "draft" : quote.status}
      documentNumber={sourceId ? null : quote.documentNumber}
      sharePath={
        !sourceId && quote.status === "published" && quote.shareToken
          ? `/q/${quote.shareToken}`
          : null
      }
      supplier={mockSupplier}
      defaultValues={defaultValues}
      restorableValues={
        sourceId ? null : getRestorableValues(id, defaultValues)
      }
      saveAction={mockSaveQuote}
      publishAction={mockPublishQuote}
      unpublishAction={mockUnpublishQuote}
    />
  )
}
