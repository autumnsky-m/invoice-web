"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { selectedPreviewAccount } from "@/lib/mock/members"
import type { SupplierImages } from "@/lib/supplier-images"
import type { MoveTarget, TrashResult, TrashSelection } from "@/lib/quote/trash"
import type { QuoteFormValues, SaveResult } from "@/lib/quote/types"
import {
  quoteFormSchema,
  supplierSchema,
  type Supplier,
} from "@/lib/validations/quote"

import { quoteStore } from "./store"

const failed = { ok: false, reason: "failed" } as const
const quoteId = z.uuid()

async function openDraft(sourceId?: string) {
  const quote = await (
    sourceId ? quoteStore.duplicateQuote(sourceId) : quoteStore.createQuote()
  ).catch(() => null)
  if (!quote) return failed

  revalidatePath("/quotes")
  return { ok: true, id: quote.id } as const
}

export async function createQuoteAction() {
  return openDraft()
}

export async function duplicateQuoteAction(id: string) {
  if (!quoteId.safeParse(id).success) return failed
  return openDraft(id)
}

export async function createFolderAction(name: string) {
  if (typeof name !== "string" || !name.trim()) return failed
  const result = await quoteStore.createFolder(name).catch(() => failed)
  if (result.ok) {
    revalidatePath("/quotes")
    revalidatePath("/trash")
  }
  return result
}

export async function setAliasAction(id: string, value: string) {
  if (!quoteId.safeParse(id).success || typeof value !== "string") return failed
  const result = await quoteStore.setAlias(id, value).catch(() => failed)
  if (result.ok) {
    revalidatePath("/quotes")
    revalidatePath(`/quotes/${id}`)
  }
  return result
}

export async function saveSupplierAction(
  value: Supplier,
  changes?: Partial<SupplierImages>
) {
  if (selectedPreviewAccount()?.status !== "approved") return failed
  const input = supplierSchema.safeParse(value)
  if (!input.success) return failed
  const result = await (
    changes
      ? quoteStore.saveSupplier(input.data, changes)
      : quoteStore.saveSupplier(input.data)
  ).catch(() => failed)
  if (result.ok) {
    revalidatePath("/supplier")
    revalidatePath("/quotes/[id]", "page")
  }
  return result
}

function refreshQuote(id: string) {
  revalidatePath("/quotes")
  revalidatePath(`/quotes/${id}`)
}

async function submitQuote(
  id: string,
  values: QuoteFormValues,
  publish: boolean
): Promise<SaveResult> {
  const parsed = quoteFormSchema.safeParse(values)
  if (!quoteId.safeParse(id).success || !parsed.success) return failed

  const result = await (
    publish
      ? quoteStore.publish(id, parsed.data)
      : quoteStore.saveQuote(id, parsed.data)
  ).catch(() => failed)
  if (!result.ok) return result
  // 번호와 공유 경로는 갱신한 작성 화면에서만 전달합니다.
  refreshQuote(id)
  return { ok: true }
}

export async function saveQuoteAction(id: string, values: QuoteFormValues) {
  return submitQuote(id, values, false)
}

export async function publishQuoteAction(id: string, values: QuoteFormValues) {
  return submitQuote(id, values, true)
}

export async function unpublishQuoteAction(id: string) {
  if (!quoteId.safeParse(id).success) return failed
  const result = await quoteStore.unpublish(id).catch(() => failed)
  if (result.ok) refreshQuote(id)
  return result
}

const moveTarget = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("quote"), id: quoteId }),
  z.strictObject({
    kind: z.literal("folder"),
    name: z.string().trim().min(1),
    version: z.union([z.uuid(), z.iso.datetime({ offset: true })]).nullable(),
    quoteIds: z.array(quoteId),
  }),
])
const trashSelection = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("quote"), batchId: z.uuid(), quoteId }),
  z.strictObject({
    kind: z.literal("batch"),
    batchId: z.uuid(),
    count: z.int().nonnegative(),
  }),
])

async function updateTrash(request: Promise<TrashResult>) {
  const result = await request.catch(() => failed)
  if (result.ok || result.reason !== "failed") {
    revalidatePath("/quotes")
    revalidatePath("/trash")
    revalidatePath("/quotes/[id]", "page")
  }
  return result
}

export async function moveToTrashAction(target: MoveTarget) {
  const input = moveTarget.safeParse(target)
  if (!input.success) return failed
  return updateTrash(quoteStore.moveToTrash(input.data))
}

export async function restoreAction(selection: TrashSelection) {
  const input = trashSelection.safeParse(selection)
  if (!input.success) return failed
  return updateTrash(quoteStore.restore(input.data))
}

export async function purgeAction(selection: TrashSelection) {
  const input = trashSelection.safeParse(selection)
  if (!input.success) return failed
  return updateTrash(quoteStore.purge(input.data))
}
