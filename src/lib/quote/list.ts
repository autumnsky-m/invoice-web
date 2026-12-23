import { calculatePlan } from "@/lib/quote/calculate"
import type { QuoteFormValues, QuoteListRow } from "@/lib/quote/types"
import type { Quote } from "@/lib/validations/quote"

export function toQuoteListRow(
  quote: Pick<Quote, "id" | "status" | "documentNumber"> & QuoteFormValues
): QuoteListRow {
  const { id, title, clientName, status, documentNumber, issueDate } = quote
  return {
    id,
    title,
    clientName,
    status,
    documentNumber,
    total: calculatePlan(quote.plans[0]?.items ?? [], quote).total,
    issueDate,
  }
}
