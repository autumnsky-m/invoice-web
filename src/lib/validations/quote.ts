import { z } from "zod"

// 화면용 구조입니다. 저장·발행 필수 항목과 숫자 범위는 Task 010에서 검사합니다.
export const quoteStatusSchema = z.enum(["draft", "published"])

export const quoteItemSchema = z.object({
  id: z.string(),
  category: z.string(),
  name: z.string(),
  description: z.string(),
  quantity: z.number().nullable(),
  days: z.number().nullable(),
  unitPrice: z.number().nullable(),
  excluded: z.boolean(),
  note: z.string(),
  position: z.number(),
})

export const quotePlanSchema = z.object({
  id: z.string(),
  name: z.string(),
  position: z.number(),
  items: z.array(quoteItemSchema),
})

export const quoteSchema = z.object({
  id: z.string(),
  documentNumber: z.string().nullable(),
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
  status: quoteStatusSchema,
  shareToken: z.string().nullable(),
  authorId: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
  plans: z.array(quotePlanSchema),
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

export type QuoteStatus = z.infer<typeof quoteStatusSchema>
export type QuoteItem = z.infer<typeof quoteItemSchema>
export type QuotePlan = z.infer<typeof quotePlanSchema>
export type Quote = z.infer<typeof quoteSchema>
export type Supplier = z.infer<typeof supplierSchema>
