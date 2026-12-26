import { z } from "zod"

import {
  columnMinimums,
  descriptionMinimum,
  descriptionWidth,
} from "@/lib/quote/item-columns"

// 품목 표에서 직접 조정한 열 너비입니다. 값이 없으면 화면별 기본 너비를 씁니다.
const columnWidth = (minimum: number) => z.int().min(minimum)
export const columnWidthsSchema = z
  .strictObject({
    name: columnWidth(columnMinimums.name),
    quantity: columnWidth(columnMinimums.quantity),
    days: columnWidth(columnMinimums.days),
    unitPrice: columnWidth(columnMinimums.unitPrice),
    amount: columnWidth(columnMinimums.amount),
    note: columnWidth(columnMinimums.note),
  })
  .refine((widths) => descriptionWidth(widths) >= descriptionMinimum)

export const quoteStatusSchema = z.enum(["draft", "published"])
export const shareTokenSchema = z.string().regex(/^[0-9a-f]{48}$/)

export const quoteItemSchema = z.object({
  id: z.string(),
  category: z.string(),
  name: z.string(),
  continuesItem: z.boolean().optional(),
  description: z.string(),
  quantity: z.number().nullable(),
  days: z.number().nullable(),
  unitPrice: z.number().nullable(),
  manualAmount: z.number().nullable().optional(),
  excluded: z.boolean(),
  note: z.string(),
  position: z.int().nonnegative(),
})

export const quotePlanSchema = z.object({
  id: z.string(),
  name: z.string().regex(/\S/),
  position: z.int().nonnegative(),
  items: z.array(quoteItemSchema),
})

const quoteFields = z.object({
  id: z.string(),
  documentNumber: z.string().min(1).nullable(),
  title: z.string(),
  clientName: z.string(),
  eventPeriod: z.string(),
  venue: z.string(),
  paymentTerms: z.string(),
  issueDate: z.iso.date(),
  validDays: z.number(),
  managementRate: z.number(),
  profitRate: z.number(),
  roundingUnit: z.number(),
  notice: z.string(),
  columnWidths: columnWidthsSchema.nullable().default(null),
  status: quoteStatusSchema,
  shareToken: shareTokenSchema.nullable(),
  authorId: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
  plans: z.array(quotePlanSchema).min(1),
})

// 입력 중인 빈칸도 받아야 공용 검사에서 누락과 범위 오류를 한꺼번에 안내할 수 있습니다.
export const quoteFormSchema = quoteFields
  .pick({
    title: true,
    clientName: true,
    eventPeriod: true,
    venue: true,
    paymentTerms: true,
    notice: true,
    columnWidths: true,
    plans: true,
  })
  .extend({
    issueDate: z.string(),
    validDays: z.number().nullable(),
    managementRate: z.number().nullable(),
    profitRate: z.number().nullable(),
    roundingUnit: z.number().nullable(),
  })

// 빈칸은 그대로 저장하고 견적서에서 숨깁니다. 법인명은 발행 시에만 검사합니다.
const supplierNumber = z
  .string()
  .regex(/^[0-9-]*$/, "숫자와 하이픈(-)만 입력해 주세요.")

export const supplierSchema = z.object({
  businessNumber: supplierNumber,
  companyName: z.string(),
  representative: z.string(),
  address: z.string(),
  businessType: z.string(),
  businessItem: z.string(),
  phone: supplierNumber,
  fax: supplierNumber,
})

export const supplierImageIdsSchema = z.strictObject({
  logo: z.uuid().nullable(),
  seal: z.uuid().nullable(),
})

export const quoteSchema = z
  .strictObject({
    ...quoteFields.shape,
    alias: z.string().nullable(),
    copiedTitle: z.string().optional(),
    trashBatchId: z.uuid().nullable(),
    supplierSnapshot: supplierSchema.nullable(),
    supplierImageIds: supplierImageIdsSchema.optional(),
  })
  .refine(
    (quote) =>
      quote.status !== "published" ||
      (quote.documentNumber !== null &&
        quote.shareToken !== null &&
        quote.supplierSnapshot !== null &&
        quote.trashBatchId === null),
    "발행된 견적의 문서번호, 링크와 공급자 정보를 확인해 주세요."
  )

export type QuoteFormValues = z.infer<typeof quoteFormSchema>
export type QuoteStatus = z.infer<typeof quoteStatusSchema>
export type QuoteItem = z.infer<typeof quoteItemSchema>
export type QuotePlan = z.infer<typeof quotePlanSchema>
export type Quote = z.infer<typeof quoteSchema>
export type Supplier = z.infer<typeof supplierSchema>
