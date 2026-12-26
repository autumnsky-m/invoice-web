"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { requireMember } from "@/lib/auth/session"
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
const revision = z.int().positive()

async function openDraft(sourceId?: string, exclude: string[] = []) {
  const quote = await (
    sourceId
      ? quoteStore.duplicateQuote(sourceId)
      : quoteStore.createQuote(exclude)
  ).catch(() => null)
  if (!quote) return failed

  revalidatePath("/quotes")
  return { ok: true, id: quote.id } as const
}

export async function createQuoteAction(exclude: string[] = []) {
  await requireMember()
  if (!Array.isArray(exclude)) return failed
  // 저장소의 알 수 없는 키 하나 때문에 제외 목록 전체를 버리지 않습니다.
  return openDraft(
    undefined,
    exclude.filter((id) => quoteId.safeParse(id).success)
  )
}

export async function duplicateQuoteAction(id: string) {
  await requireMember()
  if (!quoteId.safeParse(id).success) return failed
  return openDraft(id)
}

export async function saveCopyAction(values: QuoteFormValues) {
  await requireMember()
  const parsed = quoteFormSchema.safeParse(values)
  if (!parsed.success) return failed
  const result = await quoteStore.createCopy(parsed.data).catch(() => failed)
  if (result.ok) revalidatePath("/quotes")
  return result
}

export async function createFolderAction(name: string) {
  await requireMember()
  if (typeof name !== "string" || !name.trim()) return failed
  const result = await quoteStore.createFolder(name).catch(() => failed)
  if (result.ok) {
    revalidatePath("/quotes")
    revalidatePath("/trash")
  }
  return result
}

export async function setAliasAction(
  id: string,
  value: string,
  expected: string
) {
  await requireMember()
  if (
    !quoteId.safeParse(id).success ||
    typeof value !== "string" ||
    typeof expected !== "string"
  )
    return failed
  const result = await quoteStore
    .setAlias(id, value, expected)
    .catch(() => failed)
  // 충돌했을 때도 화면이 최신 별칭을 보여 주도록 갱신합니다.
  if (result.ok || result.reason === "alias_conflict") {
    revalidatePath("/quotes")
    revalidatePath(`/quotes/${id}`)
  }
  return result
}

/** 저장이 충돌한 화면이 최신 공급자 정보를 받아 옵니다. */
export async function latestSupplierAction() {
  await requireMember()
  return quoteStore.getSupplierSettings().catch(() => null)
}

export async function saveSupplierAction(
  value: Supplier,
  expected: number,
  changes?: Partial<SupplierImages>
) {
  await requireMember()
  const input = supplierSchema.safeParse(value)
  if (!input.success || !revision.safeParse(expected).success) return failed
  const result = await quoteStore
    .saveSupplier(input.data, expected, changes)
    .catch(() => failed)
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
  expected: number,
  supplierRevision?: number
): Promise<SaveResult> {
  const parsed = quoteFormSchema.safeParse(values)
  if (
    !quoteId.safeParse(id).success ||
    !parsed.success ||
    !revision.safeParse(expected).success
  )
    return failed

  const result = await (
    supplierRevision !== undefined
      ? quoteStore.publish(id, parsed.data, expected, supplierRevision)
      : quoteStore.saveQuote(id, parsed.data, expected)
  ).catch(() => failed)
  if (!result.ok) return result
  // 번호와 공유 경로는 갱신한 작성 화면에서만 전달합니다.
  refreshQuote(id)
  return { ok: true, revision: result.revision, updatedAt: result.updatedAt }
}

export async function saveQuoteAction(
  id: string,
  values: QuoteFormValues,
  expected: number
) {
  await requireMember()
  return submitQuote(id, values, expected)
}

export async function publishQuoteAction(
  id: string,
  values: QuoteFormValues,
  expected: number,
  supplierRevision: number
) {
  await requireMember()
  if (!revision.safeParse(supplierRevision).success) return failed
  return submitQuote(id, values, expected, supplierRevision)
}

export async function unpublishQuoteAction(id: string, expected: number) {
  await requireMember()
  if (!quoteId.safeParse(id).success || !revision.safeParse(expected).success)
    return failed
  const result = await quoteStore.unpublish(id, expected).catch(() => failed)
  if (result.ok) refreshQuote(id)
  return result
}

const moveTarget = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("quote"), id: quoteId }),
  z.strictObject({
    kind: z.literal("folder"),
    name: z.string().trim().min(1),
    version: z.uuid().nullable(),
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
  await requireMember()
  const input = moveTarget.safeParse(target)
  if (!input.success) return failed
  return updateTrash(quoteStore.moveToTrash(input.data))
}

export async function restoreAction(selection: TrashSelection) {
  await requireMember()
  const input = trashSelection.safeParse(selection)
  if (!input.success) return failed
  return updateTrash(quoteStore.restore(input.data))
}

export async function purgeAction(selection: TrashSelection) {
  await requireMember()
  const input = trashSelection.safeParse(selection)
  if (!input.success) return failed
  return updateTrash(quoteStore.purge(input.data))
}
