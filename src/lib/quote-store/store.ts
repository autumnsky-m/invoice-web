import "server-only"

import { randomBytes, randomUUID } from "node:crypto"
import fs from "node:fs/promises"
import { dirname, resolve } from "node:path"

import type { SupplierImages } from "@/lib/supplier-images"
import { koreaDate } from "@/lib/format"
import { checkForPublish, checkForSave } from "@/lib/quote/check"
import { normalizeItems } from "@/lib/quote/groups"
import { toQuoteListRow } from "@/lib/quote/list"
import { normalizeProjectName } from "@/lib/quote/projects"
import type {
  MoveTarget,
  TrashBatch,
  TrashResult,
  TrashSelection,
} from "@/lib/quote/trash"
import type { PublishResult, QuoteListRow, SaveResult } from "@/lib/quote/types"
import {
  quoteFormSchema,
  shareTokenSchema,
  supplierSchema,
  type Quote,
  type QuoteFormValues,
  type Supplier,
} from "@/lib/validations/quote"

import { initialSeal, pruneImages, readImages, updateImages } from "./images"
import { customerQuoteForToken, type CustomerQuoteResult } from "./customer"
import {
  emptyStore,
  storedQuoteSchema,
  storeSchema,
  type StoreData,
} from "./schema"
import { expireTrash, moveToTrash, resolveTrash } from "./trash"

const temporaryAuthor = "local-operator"
const failed = { ok: false, reason: "failed" } as const
const runtime = globalThis as typeof globalThis & {
  quoteStoreQueue?: Promise<void>
}

// 같은 개발 서버의 모듈 재로딩과 여러 인스턴스에서도 읽기부터 교체까지 순서를 지킵니다.
async function enqueue<T>(operation: () => Promise<T>) {
  if (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test")
    throw new Error(
      "시험용 견적 저장소는 로컬 개발 환경에서만 사용할 수 있습니다."
    )

  const result = (runtime.quoteStoreQueue ?? Promise.resolve()).then(operation)
  // 호출자에게 오류를 돌려주되 이후 요청은 계속 처리합니다.
  runtime.quoteStoreQueue = result.then(
    () => undefined,
    () => undefined
  )
  return result
}

async function readStore(file: string, at: string): Promise<StoreData> {
  let bytes: Buffer
  try {
    bytes = await fs.readFile(file)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      return emptyStore(at)
    throw error
  }

  try {
    const json = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
    return storeSchema.parse(JSON.parse(json))
  } catch {
    // JSON 및 Zod의 원본 오류에 견적 내용이 포함될 수 있습니다.
    throw new Error(
      "견적 저장 파일이 손상되었습니다. 기존 파일을 확인해 주세요."
    )
  }
}

async function writeStore(file: string, data: StoreData) {
  pruneImages(data)
  if (!storeSchema.safeParse(data).success)
    throw new Error("저장할 견적 데이터가 올바르지 않습니다.")

  await fs.mkdir(dirname(file), { recursive: true })
  const temp = `${file}.${randomUUID()}.tmp`
  const handle = await fs.open(temp, "wx", 0o600)
  try {
    try {
      await handle.writeFile(JSON.stringify(data))
      await handle.sync()
    } finally {
      await handle.close()
    }
    await fs.rename(temp, file)
  } catch (error) {
    await fs.unlink(temp).catch(() => undefined)
    throw error
  }
}

function draft(date: Date, source?: Quote): Quote {
  const at = date.toISOString()
  return {
    id: randomUUID(),
    authorId: temporaryAuthor,
    createdAt: at,
    updatedAt: at,
    status: "draft",
    alias: null,
    ...(source ? { copiedTitle: source.title } : {}),
    documentNumber: null,
    shareToken: null,
    supplierSnapshot: null,
    trashBatchId: null,
    issueDate: koreaDate(date),
    title: source?.title ?? "",
    clientName: source?.clientName ?? "",
    eventPeriod: source?.eventPeriod ?? "",
    venue: source?.venue ?? "",
    paymentTerms: source?.paymentTerms ?? "",
    notice:
      source?.notice ?? "※ 상기 견적은 행사 내용에 따라 변경될 수 있습니다.",
    validDays: source?.validDays ?? 7,
    managementRate: source?.managementRate ?? 0,
    profitRate: source?.profitRate ?? 0.1,
    roundingUnit: source?.roundingUnit ?? 1,
    plans: source
      ? source.plans.map((plan) => ({
          ...plan,
          id: randomUUID(),
          items: plan.items.map((item) => ({ ...item, id: randomUUID() })),
        }))
      : [{ id: randomUUID(), name: "1안", position: 0, items: [] }],
  }
}

function activeQuote(data: StoreData, id: string) {
  return data.quotes.find(
    (quote) => quote.id === id && quote.trashBatchId === null
  )
}

// 보관 중이거나 영구 삭제된 견적과 무관하게 처음 발행할 때만 순번을 올립니다.
function issueNumber(data: StoreData, date: Date) {
  const day = koreaDate(date)
  const sequence = (data.counters[day] ?? 0) + 1
  data.counters[day] = sequence
  return `S-miles : ${day.replaceAll("-", "")}_${String(sequence).padStart(2, "0")}`
}

function listRow(quote: Quote) {
  const row = toQuoteListRow(quote)
  if (quote.alias) row.alias = quote.alias
  // 휴지통에서는 행사명을 바꾼 복제본도 영구 삭제 전에 구별할 수 있어야 합니다.
  if (
    quote.copiedTitle !== undefined &&
    (quote.trashBatchId !== null ||
      (!quote.documentNumber && quote.copiedTitle === quote.title))
  )
    row.isCopy = true
  return row
}

function listRows(data: StoreData): QuoteListRow[] {
  return data.quotes
    .filter((quote) => quote.trashBatchId === null)
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate))
    .map(listRow)
}

function trashView(data: StoreData, date: Date) {
  const byBatch = new Map<string, QuoteListRow[]>()
  const names = new Set(data.folders.map((f) => f.name))
  for (const quote of data.quotes) {
    if (quote.trashBatchId) {
      const rows = byBatch.get(quote.trashBatchId) ?? []
      rows.push(listRow(quote))
      byBatch.set(quote.trashBatchId, rows)
    } else if (quote.title.trim()) {
      names.add(normalizeProjectName(quote.title))
    }
  }
  const trash = data.trashBatches
    .map((batch): TrashBatch => ({
      id: batch.id,
      actor:
        batch.deletedBy === temporaryAuthor ? "로컬 운영자" : "탈퇴한 회원",
      deletedAt: Date.parse(batch.deletedAt),
      folder: batch.folderName ?? undefined,
      quotes: byBatch.get(batch.id) ?? [],
    }))
    .sort((a, b) => b.deletedAt - a.deletedAt)
  return { trash, activeNames: [...names], serverNow: date.getTime() }
}

type StoreOptions = {
  dir?: string
  now?: () => Date
}

export function createQuoteStore({
  dir,
  now = () => new Date(),
}: StoreOptions = {}) {
  const file = resolve(
    dir ?? (process.env.QUOTE_STORE_DIR?.trim() || ".data"),
    "store.json"
  )

  function run<T>(operation: (data: StoreData, date: Date) => T | Promise<T>) {
    return enqueue(async () => {
      const date = now()
      const data = await readStore(file, date.toISOString())
      if (expireTrash(data, date.getTime())) await writeStore(file, data)
      return operation(data, date)
    })
  }

  async function insert(data: StoreData, quote: Quote) {
    data.quotes.unshift(quote)
    await writeStore(file, data)
    return quote
  }

  function changeTrash(change: (data: StoreData, date: Date) => TrashResult) {
    return run(async (data, date) => {
      const result = change(data, date)
      if (result.ok) await writeStore(file, data)
      return result
    })
  }

  function save(id: string, values: QuoteFormValues, publish: boolean) {
    const input = quoteFormSchema.safeParse(values)
    return run<PublishResult>(async (data, date) => {
      const quote = activeQuote(data, id)
      if (!quote || quote.status !== "draft" || !input.success) return failed
      const supplier = publish ? supplierSchema.parse(data.supplier) : null
      const check = supplier
        ? checkForPublish(input.data, supplier)
        : checkForSave(input.data)
      if (!check.ok) return check

      // 발행 실패 시 본문·순번·링크 중 일부만 남지 않도록 한 번에 교체합니다.
      const next = storedQuoteSchema.safeParse({
        ...quote,
        ...input.data,
        updatedAt: date.toISOString(),
        plans: input.data.plans.map((plan, position) => ({
          ...plan,
          position,
          items: normalizeItems(plan.items),
        })),
        ...(supplier && {
          status: "published",
          supplierSnapshot: supplier,
          supplierImageIds: data.supplier.imageIds,
          documentNumber: quote.documentNumber ?? issueNumber(data, date),
          shareToken: quote.shareToken ?? randomBytes(24).toString("hex"),
        }),
      })
      if (!next.success) return failed
      Object.assign(quote, next.data)
      await writeStore(file, data)
      if (publish && quote.documentNumber && quote.shareToken)
        return {
          ok: true,
          documentNumber: quote.documentNumber,
          shareToken: quote.shareToken,
        }
      return { ok: true }
    })
  }

  return {
    createQuote() {
      return run((data, date) => insert(data, draft(date)))
    },

    getQuote(id: string) {
      return run((data) => activeQuote(data, id) ?? null)
    },

    async getCustomerQuote(token: string): Promise<CustomerQuoteResult> {
      // 형식이 틀린 주소는 저장소를 열거나 만료 처리를 하기 전에 거절합니다.
      if (!shareTokenSchema.safeParse(token).success)
        return { kind: "notFound" }
      try {
        return await run((data, date) =>
          customerQuoteForToken(data.quotes, token, date, (ids) =>
            readImages(data, ids)
          )
        )
      } catch {
        // 파일 경로·원본 오류·전체 토큰을 기록하거나 고객에게 전달하지 않습니다.
        console.error("고객 견적서 조회 실패", token.slice(0, 4))
        return { kind: "error" }
      }
    },

    getEditor(id: string) {
      return run((data) => {
        const quote = data.quotes.find((q) => q.id === id)
        if (!quote) return null
        if (quote.trashBatchId) {
          const batch = data.trashBatches.find(
            (b) => b.id === quote.trashBatchId
          )
          return {
            kind: "trash",
            folderId: batch?.folderName ? batch.id : null,
          } as const
        }
        const published = quote.status === "published"
        const supplier =
          published && quote.supplierSnapshot
            ? quote.supplierSnapshot
            : supplierSchema.parse(data.supplier)
        // 이미지 없이 발행된 견적에도 현재 공급자의 도장이 소급되지 않도록 합니다.
        const images = readImages(
          data,
          published ? quote.supplierImageIds : data.supplier.imageIds
        )
        return { kind: "active", quote, supplier, images } as const
      })
    },

    listTrash() {
      return run(trashView)
    },

    moveToTrash(target: MoveTarget) {
      return changeTrash((data, date) =>
        moveToTrash(data, target, {
          id: randomUUID(),
          deletedBy: temporaryAuthor,
          deletedAt: date.toISOString(),
        })
      )
    },

    restore(selection: TrashSelection) {
      return changeTrash((data, date) =>
        resolveTrash(data, selection, "restore", date)
      )
    },

    purge(selection: TrashSelection) {
      return changeTrash((data, date) =>
        resolveTrash(data, selection, "purge", date)
      )
    },

    listQuotes() {
      return run(listRows)
    },

    listProjects() {
      return run((data) => ({
        quotes: listRows(data),
        // 이전 파일에 저장된 폴더는 기존 생성 시각으로 구별합니다.
        manualFolders: data.folders.map(({ name, version, createdAt }) => ({
          name,
          version: version ?? createdAt,
        })),
      }))
    },

    async createFolder(value: string) {
      const name = normalizeProjectName(value)
      if (!name) return failed
      return run(async (data, date) => {
        // 동시에 만든 폴더나 먼저 저장된 행사명도 같은 쓰기 순서에서 확인합니다.
        const exists =
          data.folders.some((folder) => folder.name === name) ||
          data.quotes.some(
            (quote) =>
              quote.trashBatchId === null &&
              normalizeProjectName(quote.title) === name
          )
        if (!exists) {
          data.folders.unshift({
            name,
            createdAt: date.toISOString(),
            version: randomUUID(),
          })
          await writeStore(file, data)
        }
        return { ok: true, name, created: !exists } as const
      })
    },

    setAlias(id: string, value: string) {
      return run(async (data) => {
        const quote = activeQuote(data, id)
        if (!quote) return failed
        // 발행 후에도 바꿀 수 있는 운영자 정보입니다. 본문의 복구 기준 시각은 유지합니다.
        const alias = value.trim() || null
        if (quote.alias !== alias) {
          quote.alias = alias
          await writeStore(file, data)
        }
        return { ok: true } as const
      })
    },

    getSupplier() {
      return run((data) => supplierSchema.parse(data.supplier))
    },

    getSupplierSettings() {
      return run(async (data) => ({
        supplier: supplierSchema.parse(data.supplier),
        images: readImages(data, data.supplier.imageIds),
        suggestedSeal:
          !dir && !data.supplier.imageIds ? await initialSeal() : null,
      }))
    },

    async saveSupplier(value: Supplier, changes?: Partial<SupplierImages>) {
      const input = supplierSchema.safeParse(value)
      if (!input.success) return failed
      return run(async (data, date) => {
        if (changes) {
          try {
            await updateImages(data, changes)
          } catch {
            return failed
          }
        }
        data.supplier = {
          ...data.supplier,
          ...input.data,
          updatedAt: date.toISOString(),
        }
        await writeStore(file, data)
        return { ok: true } as const
      })
    },

    saveQuote(id: string, values: QuoteFormValues): Promise<SaveResult> {
      return save(id, values, false)
    },

    publish(id: string, values: QuoteFormValues) {
      return save(id, values, true)
    },

    unpublish(id: string) {
      return run(async (data, date) => {
        const quote = activeQuote(data, id)
        if (!quote || quote.status !== "published") return failed
        quote.status = "draft"
        quote.updatedAt = date.toISOString()
        await writeStore(file, data)
        return { ok: true } as const
      })
    },

    duplicateQuote(id: string) {
      return run((data, date) => {
        const source = activeQuote(data, id)
        return source ? insert(data, draft(date, source)) : null
      })
    },
  }
}

export const quoteStore = createQuoteStore()
