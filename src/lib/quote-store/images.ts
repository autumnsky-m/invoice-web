import "server-only"

import { randomUUID } from "node:crypto"
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import sharp from "sharp"
import { z } from "zod"

import {
  imageLimits,
  imageSlots,
  noImages,
  pngPrefix,
  type ImageSlot,
  type SupplierImages,
} from "@/lib/supplier-images"

import type { StoreData } from "./schema"

type ImageIds = NonNullable<StoreData["supplier"]["imageIds"]>
const input = z.string().max(490000).startsWith(pngPrefix).nullable().optional()
const changes = z.strictObject({ logo: input, seal: input })

// 프리뷰에서 크기를 줄인 PNG만 수신하고 서버에서 다시 디코딩해 부가 정보를 제거합니다.
async function verifiedPng(slot: ImageSlot, value: string) {
  const limits = imageLimits[slot]
  const bytes = Buffer.from(value.slice(pngPrefix.length), "base64")
  const image = sharp(bytes, {
    limitInputPixels: limits.width * limits.height,
    failOn: "warning",
  })
  const meta = await image.metadata()
  if (
    meta.format !== "png" ||
    meta.width > limits.width ||
    meta.height > limits.height ||
    (meta.pages ?? 1) !== 1
  )
    throw new Error("올바른 이미지를 선택해 주세요.")
  const normalized = await image.png().toBuffer()
  return pngPrefix + normalized.toString("base64")
}

export async function initialSeal() {
  if (process.env.NODE_ENV !== "development") return null
  try {
    const bytes = await readFile(
      resolve(
        /* turbopackIgnore: true */ process.cwd(),
        ".data-supplier-setup",
        "initial-seal.png"
      )
    )
    return await verifiedPng("seal", pngPrefix + bytes.toString("base64"))
  } catch {
    // 첫 설정용 자료가 없는 개발 환경에서도 직접 등록할 수 있습니다.
    return null
  }
}

// 한 번 저장한 버전은 수정하지 않고 발행본과 공통 설정이 같은 파일을 참조합니다.
export async function updateImages(
  data: StoreData,
  patch: Partial<SupplierImages>
) {
  const parsed = changes.parse(patch)
  const ids: ImageIds = { ...noImages, ...data.supplier.imageIds }
  for (const slot of imageSlots) {
    const value = parsed[slot]
    if (value === undefined) continue
    if (value === null) {
      ids[slot] = null
      continue
    }
    const png = await verifiedPng(slot, value)
    const id = randomUUID()
    data.imageFiles ??= {}
    data.imageFiles[id] = png
    ids[slot] = id
  }
  data.supplier.imageIds = ids
}

export function readImages(data: StoreData, ids?: ImageIds): SupplierImages {
  function read(id?: string | null) {
    if (!id) return null
    const file = data.imageFiles?.[id]
    if (!file) throw new Error("공급자 이미지를 불러오지 못했습니다.")
    return file
  }
  return { logo: read(ids?.logo), seal: read(ids?.seal) }
}

export function pruneImages(data: StoreData) {
  if (!data.imageFiles) return
  const used = new Set<string>()
  for (const ids of [
    data.supplier.imageIds,
    ...data.quotes.map((q) => q.supplierImageIds),
  ]) {
    if (ids?.seal) used.add(ids.seal)
    if (ids?.logo) used.add(ids.logo)
  }
  for (const id of Object.keys(data.imageFiles)) {
    if (!used.has(id)) delete data.imageFiles[id]
  }
}
