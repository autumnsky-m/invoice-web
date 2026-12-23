import { z } from "zod"

import { checkForPublish, checkForSave } from "@/lib/quote/check"
import { normalizeProjectName } from "@/lib/quote/projects"
import {
  quoteItemSchema,
  quotePlanSchema,
  quoteSchema,
  supplierSchema,
  supplierImageIdsSchema,
  type Quote,
} from "@/lib/validations/quote"

const timestamp = z.iso.datetime({ offset: true })
const folderName = z
  .string()
  .min(1)
  .refine((name) => name === normalizeProjectName(name))

function inOrder(rows: { position: number }[]) {
  return rows.every((row, index) => row.position === index)
}

const item = z.strictObject({ ...quoteItemSchema.shape, id: z.uuid() })
const plan = z.strictObject({
  ...quotePlanSchema.shape,
  id: z.uuid(),
  items: z.array(item).refine(inOrder),
})

// 새 견적을 만든 직후에는 행사명과 광고주를 아직 입력하지 않았습니다.
function validContents(quote: Quote) {
  if ((quote.documentNumber === null) !== (quote.shareToken === null))
    return false
  if (quote.status === "published") {
    return (
      quote.supplierSnapshot !== null &&
      checkForPublish(quote, quote.supplierSnapshot).ok
    )
  }
  const result = checkForSave(quote)
  if (result.ok) return true
  return (
    quote.title === "" &&
    quote.clientName === "" &&
    quote.documentNumber === null &&
    quote.plans.length === 1 &&
    quote.plans[0].items.length === 0 &&
    result.fields.every(
      (field) => field.path === "title" || field.path === "clientName"
    )
  )
}

export const storedQuoteSchema = quoteSchema
  .safeExtend({
    id: z.uuid(),
    authorId: z.string().min(1),
    plans: z.array(plan).min(1).refine(inOrder),
    supplierSnapshot: z.strictObject(supplierSchema.shape).nullable(),
  })
  .refine(validContents)

function unique(values: string[]) {
  return new Set(values).size === values.length
}

export const storeSchema = z
  .strictObject({
    quotes: z.array(storedQuoteSchema),
    imageFiles: z
      .record(z.uuid(), z.string().startsWith("data:image/png;base64,"))
      .optional(),
    supplier: z.strictObject({
      imageIds: supplierImageIdsSchema.optional(),
      ...supplierSchema.shape,
      id: z.literal(1),
      updatedAt: timestamp,
    }),
    folders: z.array(
      z.strictObject({
        name: folderName,
        createdAt: timestamp,
        version: z.uuid().optional(),
      })
    ),
    trashBatches: z.array(
      z.strictObject({
        id: z.uuid(),
        folderName: folderName.nullable(),
        manual: z.boolean(),
        deletedBy: z.string().min(1),
        deletedAt: timestamp,
      })
    ),
    counters: z.record(z.iso.date(), z.int().positive()),
  })
  .refine(({ quotes, folders, trashBatches }) => {
    const batches = new Map(trashBatches.map((batch) => [batch.id, batch]))
    const counts = new Map<string, number>()
    for (const quote of quotes) {
      if (!quote.trashBatchId) continue
      const batch = batches.get(quote.trashBatchId)
      if (
        !batch ||
        (batch.folderName &&
          normalizeProjectName(quote.title) !== batch.folderName)
      )
        return false
      counts.set(batch.id, (counts.get(batch.id) ?? 0) + 1)
    }
    const plans = quotes.flatMap((quote) => quote.plans)
    return (
      batches.size === trashBatches.length &&
      unique(folders.map((folder) => folder.name)) &&
      unique(quotes.map((quote) => quote.id)) &&
      unique(quotes.flatMap((quote) => quote.documentNumber ?? [])) &&
      unique(quotes.flatMap((quote) => quote.shareToken ?? [])) &&
      unique(plans.map((plan) => plan.id)) &&
      unique(plans.flatMap((plan) => plan.items.map((item) => item.id))) &&
      trashBatches.every((batch) =>
        batch.folderName
          ? batch.manual || counts.has(batch.id)
          : !batch.manual && counts.get(batch.id) === 1
      )
    )
  })

export type StoreData = z.infer<typeof storeSchema>

export function emptyStore(at: string): StoreData {
  return {
    quotes: [],
    supplier: {
      id: 1,
      companyName: "",
      businessNumber: "",
      representative: "",
      address: "",
      businessType: "",
      businessItem: "",
      phone: "",
      fax: "",
      updatedAt: at,
    },
    folders: [],
    trashBatches: [],
    counters: {},
  }
}
