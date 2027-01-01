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
  z.strictObject({ kind: z.literal("minutes"), id: z.uuid() }),
  z.strictObject({
    kind: z.literal("folder"),
    name: z.string().trim().min(1),
    version: z.uuid().nullable(),
    quoteIds: z.array(quoteId),
    minutesIds: z.array(z.uuid()).default([]),
  }),
])
const trashSelection = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("minutes"),
    batchId: z.uuid(),
    minutesId: z.uuid(),
  }),
  z.strictObject({ kind: z.literal("quote"), batchId: z.uuid(), quoteId }),
  z.strictObject({
    kind: z.literal("batch"),
    batchId: z.uuid(),
    count: z.int().nonnegative(),
    minutesIds: z.array(z.uuid()).optional(),
  }),
])

function revalidateTrash() {
  revalidatePath("/quotes")
  revalidatePath("/trash")
  revalidatePath("/minutes")
  revalidatePath("/minutes/[id]", "page")
  revalidatePath("/quotes/[id]", "page")
}

const changed = (result: TrashResult) => result.ok || result.reason !== "failed"

async function updateTrash(request: Promise<TrashResult>) {
  const result = await request.catch(() => failed)
  if (changed(result)) revalidateTrash()
  return result
}

// 한 건씩 순서대로 처리해 하나가 실패해도 나머지는 진행하고, 화면은 한 번만 갱신합니다.
async function updateManyTrash<T>(
  inputs: T[],
  run: (input: T) => Promise<TrashResult>
) {
  const results: TrashResult[] = []
  for (const input of inputs) results.push(await run(input).catch(() => failed))
  if (results.some(changed)) revalidateTrash()
  return results
}

// 개수 상한은 두지 않습니다. [모두 선택]이 항상 되어야 하고 요청 크기는 Next.js가 1MB로 막습니다.
const moveTargets = z.array(moveTarget).min(1)
const trashSelections = z.array(trashSelection).min(1)
const trashActions = z.enum(["restore", "purge"])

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

/** 결과는 보낸 순서대로 돌려줍니다. 입력이 잘못되면 아무것도 하지 않고 null입니다. */
export async function moveManyToTrashAction(targets: MoveTarget[]) {
  await requireMember()
  const input = moveTargets.safeParse(targets)
  if (!input.success) return null
  return updateManyTrash(input.data, (target) => quoteStore.moveToTrash(target))
}

export async function resolveManyTrashAction(
  selections: TrashSelection[],
  action: "restore" | "purge"
) {
  await requireMember()
  const input = trashSelections.safeParse(selections)
  const kind = trashActions.safeParse(action)
  if (!input.success || !kind.success) return null
  if (kind.data === "restore")
    return updateManyTrash(input.data, (selection) =>
      quoteStore.restore(selection)
    )
  // 이미지 정리는 미사용 파일 전체를 찾으므로 마지막에 한 번만 합니다.
  const results = await updateManyTrash(input.data, (selection) =>
    quoteStore.purge(selection, false)
  )
  if (results.some((result) => result.ok && result.quoteIds.length))
    await quoteStore.pruneImages()
  return results
}
