import "server-only"
import { z } from "zod"
import { createAdminClient } from "@/lib/supabase/admin"
import { readImages } from "./images"

import {
  calculatePlan,
  type CalculationConditions,
} from "@/lib/quote/calculate"
import type { CustomerQuote } from "@/lib/quote/types"

import { quoteValidity } from "@/lib/quote/validity"
import {
  supplierSchema,
  quoteFormSchema,
  quoteItemSchema,
  supplierImageIdsSchema,
  shareTokenSchema,
  type QuotePlan,
} from "@/lib/validations/quote"

export type CustomerQuoteResult =
  | { kind: "ok"; quote: CustomerQuote }
  | { kind: "notFound" }
  | { kind: "error" }

function customerPlan(
  plan: Pick<QuotePlan, "name" | "items">,
  conditions: CalculationConditions
): CustomerQuote["plans"][number] {
  const amounts = calculatePlan(plan.items, conditions)
  if (amounts.error) throw new Error("견적 금액을 계산할 수 없습니다.")
  return {
    name: plan.name,
    items: plan.items.map((item) => ({
      category: item.category,
      continuesItem: item.continuesItem ?? false,
      name: item.name,
      description: item.description,
      quantity: item.quantity,
      days: item.days,
      unitPrice: item.unitPrice,
      excluded: item.excluded,
      note: item.note,
      amount: amounts.itemAmounts[item.id],
    })),
    amounts: {
      categorySubtotals: amounts.categorySubtotals,
      subtotal: amounts.subtotal,
      managementFee: amounts.managementFee,
      profit: amounts.profit,
      total: amounts.total,
    },
  }
}

const issued = quoteFormSchema.extend({
  documentNumber: z.string().min(1),
  issueDate: z.iso.date(),
  validDays: z.number(),
  managementRate: z.number(),
  profitRate: z.number(),
  roundingUnit: z.number(),
  supplierSnapshot: supplierSchema,
  supplierImageIds: supplierImageIdsSchema.nullable(),
  plans: z
    .array(
      z.object({
        name: z.string(),
        items: z
          .array(quoteItemSchema.omit({ id: true, position: true }))
          .min(1),
      })
    )
    .min(1),
})

export async function getCustomerQuote(
  token: string
): Promise<CustomerQuoteResult> {
  if (!shareTokenSchema.safeParse(token).success) return { kind: "notFound" }
  try {
    const { data, error } = await createAdminClient().rpc("customer_quote", {
      p_token: token,
    })
    if (error) throw new Error()
    if (data === null) return { kind: "notFound" }
    const quote = issued.parse(data)
    const {
      documentNumber,
      title,
      clientName,
      eventPeriod,
      venue,
      paymentTerms,
      issueDate,
      validDays,
      managementRate,
      profitRate,
      notice,
      columnWidths,
    } = quote
    return {
      kind: "ok",
      quote: {
        documentNumber,
        title,
        clientName,
        eventPeriod,
        venue,
        paymentTerms,
        issueDate,
        validDays,
        managementRate,
        profitRate,
        notice,
        columnWidths,
        ...quoteValidity(issueDate, validDays, new Date()),
        supplier: quote.supplierSnapshot,
        images: await readImages(quote.supplierImageIds),
        plans: quote.plans.map((plan) =>
          customerPlan(
            {
              name: plan.name,
              items: plan.items.map((item, position) => ({
                ...item,
                position,
                id: String(position),
              })),
            },
            quote
          )
        ),
      },
    }
  } catch {
    console.error(
      JSON.stringify({ event: "customer_quote", stage: "read", status: 503 })
    )
    return { kind: "error" }
  }
}
