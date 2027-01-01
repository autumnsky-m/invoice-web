import "server-only"
import { minutesSummary } from "@/lib/minutes-store/rows"
import { minutesStore } from "@/lib/minutes-store/store"

import { z } from "zod"
import { createSupabaseClient } from "@/lib/supabase/server"
import { checkForSave, checkForPublish } from "@/lib/quote/check"
import { normalizeItems } from "@/lib/quote/groups"
import { normalizeProjectName } from "@/lib/quote/projects"
import type {
  MoveTarget,
  TrashBatch,
  TrashResult,
  TrashSelection,
} from "@/lib/quote/trash"
import type { CopyResult, PublishResult, SaveResult } from "@/lib/quote/types"
import {
  quoteFormSchema,
  shareTokenSchema,
  type QuoteFormValues,
} from "@/lib/validations/quote"
import { getCustomerQuote } from "./customer"
import { pruneImages, readImages } from "./images"
import {
  currentSupplier,
  getSupplier,
  getSupplierSettings,
  getSupplierState,
  saveSupplier,
} from "./supplier"
import { failure, listRow, pages, parseQuote, revision, saved } from "./rows"

async function getQuote(id: string) {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("editor_quote", { p_id: id })
  if (error) throw new Error("견적을 불러오지 못했습니다.")
  return data === null ? null : parseQuote(data)
}

async function getEditor(id: string) {
  const quote = await getQuote(id)
  if (!quote) {
    const client = await createSupabaseClient()
    const { data, error } = await client.rpc("trashed_quote", { p_id: id })
    if (error) throw new Error("휴지통을 확인하지 못했습니다.")
    const batch = data?.[0]
    return batch
      ? ({
          kind: "trash",
          folderId: batch.is_folder ? batch.batch_id : null,
        } as const)
      : null
  }
  if (quote.status === "published") {
    if (!quote.supplierSnapshot)
      throw new Error("발행 당시 정보를 불러오지 못했습니다.")
    return {
      kind: "active",
      quote,
      supplier: quote.supplierSnapshot,
      images: await readImages(quote.supplierImageIds),
      supplierRevision: null,
    } as const
  }
  return { kind: "active", quote, ...(await getSupplierState()) } as const
}

async function insert(source?: string) {
  const client = await createSupabaseClient()
  const { data, error } =
    source === undefined
      ? await client.rpc("create_quote")
      : await client.rpc("duplicate_quote", { p_source: source })
  if (error) throw new Error("견적 생성 실패")
  return data ? getQuote(data) : null
}

// 손대지 않은 빈 견적이 있으면 다시 씁니다. 제외 목록은 이 브라우저에 입력이 남은 견적입니다.
async function openNew(exclude: string[]) {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("open_new_quote", {
    p_exclude: exclude,
  })
  if (error) throw new Error("견적 생성 실패")
  return data ? getQuote(data) : null
}

const conflict = { ok: false, reason: "quote_conflict" } as const
const rejected = z.object({
  ok: z.literal(false),
  reason: z.enum([
    "not_found",
    "quote_conflict",
    "supplier_conflict",
    "missing_supplier",
    "invalid",
  ]),
})
const issued = saved.extend({
  documentNumber: z.string().min(1),
  shareToken: shareTokenSchema,
})
async function supplierConflict() {
  return {
    ok: false,
    reason: "supplier_conflict",
    latest: await getSupplierState(),
  } as const
}

async function save(
  id: string,
  values: QuoteFormValues,
  expected: number,
  supplierVersion: number | null
): Promise<PublishResult> {
  const parsed = quoteFormSchema.safeParse(values)
  if (!parsed.success || !revision.safeParse(expected).success) return failure
  const publish = supplierVersion !== null
  if (publish && !revision.safeParse(supplierVersion).success) return failure
  const body = parsed.data
  if (publish) {
    const state = await currentSupplier()
    if (state.supplierRevision !== supplierVersion) return supplierConflict()
    const check = checkForPublish(body, state.supplier)
    if (!check.ok) return check
  } else {
    const check = checkForSave(body)
    if (!check.ok) return check
  }
  body.plans.forEach((plan, position) => {
    plan.position = position
    plan.items = normalizeItems(plan.items)
  })
  const client = await createSupabaseClient()
  const args = { p_id: id, p_body: body, p_revision: expected }
  const { data, error } = publish
    ? await client.rpc("publish_quote", {
        ...args,
        p_supplier_revision: supplierVersion,
      })
    : await client.rpc("save_quote", args)
  if (error) return failure
  const invalid = rejected.safeParse(data)
  if (invalid.success) {
    if (invalid.data.reason === "supplier_conflict") return supplierConflict()
    if (
      invalid.data.reason === "quote_conflict" ||
      invalid.data.reason === "not_found"
    )
      return conflict
    return failure
  }
  const result = publish ? issued.parse(data) : saved.parse(data)
  if (publish) await pruneImages()
  return result
}

async function unpublish(id: string, expected: number): Promise<SaveResult> {
  if (!revision.safeParse(expected).success) return failure
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("unpublish_quote", {
    p_id: id,
    p_revision: expected,
  })
  if (error) return failure
  if (rejected.safeParse(data).data?.reason === "quote_conflict")
    return conflict
  return saved.parse(data)
}

const copied = z.object({ ok: z.literal(true), id: z.uuid() })

// 저장이 막힌 화면의 입력을 원본을 건드리지 않고 새 견적으로 남깁니다.
async function createCopy(values: QuoteFormValues): Promise<CopyResult> {
  const parsed = quoteFormSchema.safeParse(values)
  if (!parsed.success) return failure
  const body = parsed.data
  const check = checkForSave(body)
  if (!check.ok) return check
  body.plans.forEach((plan, position) => {
    // 원본과 겹치지 않도록 안과 품목의 식별자를 새로 만듭니다.
    plan.id = crypto.randomUUID()
    plan.position = position
    plan.items = normalizeItems(plan.items).map((item) => ({
      ...item,
      id: crypto.randomUUID(),
    }))
  })
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("create_quote_copy", {
    p_body: body,
  })
  const result = copied.safeParse(data)
  return error || !result.success ? failure : result.data
}

async function listQuotes() {
  const client = await createSupabaseClient()
  const rows = await pages((from, to) =>
    client
      .rpc("list_quote_rows")
      .order("issue_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to)
  )
  return rows.map((row) => listRow(row.entry))
}
async function folders() {
  const client = await createSupabaseClient()
  return pages((from, to) =>
    client
      .from("project_folders")
      .select("name,version")
      .order("created_at", { ascending: false })
      .order("name")
      .range(from, to)
  )
}
async function listProjects() {
  const [quotes, manualFolders] = await Promise.all([listQuotes(), folders()])
  return { quotes, manualFolders }
}
const created = z.object({
  ok: z.literal(true),
  name: z.string(),
  created: z.boolean(),
})
async function createFolder(value: string) {
  const name = normalizeProjectName(value)
  if (!name) return failure
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("create_folder", { p_name: name })
  return error ? failure : created.parse(data)
}
const aliasResult = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true) }),
  z.object({
    ok: z.literal(false),
    reason: z.literal("alias_conflict"),
    alias: z.string(),
  }),
])
// expected는 화면이 알고 있던 별칭입니다. 그 사이에 바뀌었으면 덮어쓰지 않습니다.
async function setAlias(id: string, value: string, expected: string) {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("change_quote_alias", {
    p_id: id,
    p_alias: value.trim(),
    p_expected: expected,
  })
  const result = aliasResult.safeParse(data)
  return error || !result.success ? failure : result.data
}
async function listTrash() {
  const client = await createSupabaseClient()
  const [batches, activeNames] = await Promise.all([
    pages((from, to) =>
      client
        .rpc("list_document_trash")
        .order("deleted_at", { ascending: false })
        .order("batch_id")
        .range(from, to)
    ),
    minutesStore.projects(),
  ])
  const trash: TrashBatch[] = batches.map((b) => ({
    id: b.batch_id,
    actor: b.actor,
    folder: b.folder_name || undefined,
    deletedAt: Date.parse(b.deleted_at),
    quotes: z.array(z.unknown()).parse(b.quotes).map(listRow),
    minutes: z.array(minutesSummary).parse(b.minutes),
  }))
  return {
    trash,
    activeNames,
    serverNow: batches.length ? Date.parse(batches[0].server_now) : Date.now(),
  }
}

const trashResult = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    batchId: z.uuid(),
    quoteIds: z.array(z.uuid()),
    minutesIds: z.array(z.uuid()),
  }),
  z.object({
    ok: z.literal(false),
    reason: z.enum(["published", "shared", "stale"]),
  }),
])
async function changeTrash(
  input: MoveTarget | TrashSelection,
  action: "move_to_trash" | "restore_trash" | "purge_trash",
  prune = true
): Promise<TrashResult> {
  const client = await createSupabaseClient()
  const { data, error } =
    action === "move_to_trash"
      ? await client.rpc(action, { p_target: input })
      : await client.rpc(action, { p_selection: input })
  if (error) return failure
  const result = trashResult.parse(data)
  if (prune && result.ok && result.quoteIds.length && action === "purge_trash")
    await pruneImages()
  return result
}

export const quoteStore = {
  async createQuote(exclude?: string[]) {
    const quote = exclude ? await openNew(exclude) : await insert()
    if (!quote) throw new Error("견적 생성 실패")
    return quote
  },
  duplicateQuote: (source: string) => insert(source),
  createCopy,
  getQuote,
  getEditor,
  getCustomerQuote,
  listQuotes,
  listProjects,
  createFolder,
  setAlias,
  getSupplier,
  getSupplierSettings,
  saveSupplier,
  saveQuote: (
    id: string,
    values: QuoteFormValues,
    expected: number
  ): Promise<SaveResult> => save(id, values, expected, null),
  publish: (
    id: string,
    values: QuoteFormValues,
    expected: number,
    supplierVersion: number
  ) => save(id, values, expected, supplierVersion),
  unpublish,
  listTrash,
  moveToTrash: (target: MoveTarget) => changeTrash(target, "move_to_trash"),
  restore: (selection: TrashSelection) =>
    changeTrash(selection, "restore_trash"),
  purge: (selection: TrashSelection, prune?: boolean) =>
    changeTrash(selection, "purge_trash", prune),
  pruneImages,
}
