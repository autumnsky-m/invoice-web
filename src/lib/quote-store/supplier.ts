import "server-only"

import { z } from "zod"
import { createSupabaseClient } from "@/lib/supabase/server"
import { supplierSchema, type Supplier } from "@/lib/validations/quote"
import { imageSlots, type SupplierImages } from "@/lib/supplier-images"
import {
  initialSeal,
  pruneImages,
  readImages,
  removeUploads,
  uploadImages,
} from "./images"
import { failure, revision, saved, isoTime } from "./rows"

export async function currentSupplier() {
  const client = await createSupabaseClient()
  const { data, error } = await client
    .from("supplier")
    .select("*")
    .eq("id", 1)
    .single()
  if (error || !data) throw new Error("공급자 정보 조회 실패")
  const supplier = supplierSchema.parse({
    businessNumber: data.business_number,
    companyName: data.company_name,
    representative: data.representative,
    address: data.address,
    businessType: data.business_type,
    businessItem: data.business_item,
    phone: data.phone,
    fax: data.fax,
  })
  return {
    supplier,
    ids: { logo: data.logo_id, seal: data.seal_id },
    supplierRevision: data.revision,
    updatedAt: isoTime(data.updated_at),
  }
}

export async function getSupplier() {
  return (await currentSupplier()).supplier
}
export async function getSupplierState() {
  const { supplier, ids, supplierRevision } = await currentSupplier()
  return { supplier, images: await readImages(ids), supplierRevision }
}

export async function getSupplierSettings() {
  const state = await getSupplierState()
  return {
    ...state,
    suggestedSeal:
      state.supplierRevision === 1 && !state.images.seal
        ? await initialSeal()
        : null,
  }
}

const resultSchema = z.union([
  saved,
  z.object({
    ok: z.literal(false),
    reason: z.enum(["supplier_conflict", "invalid"]),
  }),
])

export async function saveSupplier(
  value: Supplier,
  expected: number,
  changes: Partial<SupplierImages> = {}
) {
  const parsed = supplierSchema.safeParse(value)
  if (!parsed.success || !revision.safeParse(expected).success) return failure
  // 먼저 RLS로 현재 회원과 기존 버전을 확인합니다. 최종 비교는 저장 함수의 행 잠금 안에서 합니다.
  const before = await currentSupplier()
  const conflict = { ok: false, reason: "supplier_conflict" } as const
  if (before.supplierRevision !== expected) return conflict
  const client = await createSupabaseClient()
  const ids = await uploadImages(changes)
  const { data, error } = await client
    .rpc("save_supplier", {
      p_fields: parsed.data,
      p_revision: expected,
      p_images: ids,
    })
    .then(
      (response) => response,
      () => ({ data: null, error: true })
    )
  const savedResult = resultSchema.safeParse(data)
  if (error || !savedResult.success) {
    // PostgreSQL이 거절한 요청은 커밋되지 않았습니다. 통신 장애와 구분합니다.
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      typeof error.code === "string" &&
      /^(22|23|42)[A-Z0-9]{3}$/.test(error.code)
    ) {
      await removeUploads(ids)
      return failure
    }
    // 응답이 끊겨도 이미 저장된 이미지일 수 있습니다. 확인되지 않은 파일은 삭제하지 않습니다.
    const latest = await currentSupplier()
    if (
      latest.supplierRevision !== expected + 1 ||
      JSON.stringify(latest.supplier) !== JSON.stringify(parsed.data) ||
      !imageSlots.every(
        (slot) =>
          latest.ids[slot] === (slot in ids ? ids[slot] : before.ids[slot])
      )
    )
      return failure
    await pruneImages()
    return {
      ok: true,
      revision: latest.supplierRevision,
      updatedAt: latest.updatedAt,
    } as const
  }
  const result = savedResult.data
  if (!result.ok) {
    await removeUploads(ids)
    return result.reason === "supplier_conflict" ? conflict : failure
  }
  await pruneImages()
  return result
}
