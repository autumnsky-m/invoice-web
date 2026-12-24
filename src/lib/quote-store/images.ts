import "server-only"

import { randomUUID } from "node:crypto"
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import sharp from "sharp"
import { z } from "zod"

import {
  imageLimits,
  imageSlots,
  pngPrefix,
  type ImageSlot,
  type SupplierImages,
} from "@/lib/supplier-images"

import { createAdminClient } from "@/lib/supabase/admin"
import { supplierImageIdsSchema } from "@/lib/validations/quote"

type ImageIds = z.infer<typeof supplierImageIdsSchema>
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

function bucket() {
  return createAdminClient().storage.from("supplier-images")
}
export async function readImages(
  ids?: ImageIds | null
): Promise<SupplierImages> {
  const read = async (slot: ImageSlot) => {
    const id = ids?.[slot]
    if (!id) return null
    const { data, error } = await bucket().download(
      `${slot}/${z.uuid().parse(id)}.png`
    )
    if (error || !data) throw new Error("공급자 이미지를 불러오지 못했습니다.")
    return pngPrefix + Buffer.from(await data.arrayBuffer()).toString("base64")
  }
  const [logo, seal] = await Promise.all([read("logo"), read("seal")])
  return { logo, seal }
}

async function removeFiles(paths: string[]) {
  if (!paths.length) return
  const { error } = await bucket().remove(paths)
  if (error) throw new Error()
}

export async function removeUploads(ids: Partial<ImageIds>) {
  try {
    await removeFiles(
      imageSlots.flatMap((slot) =>
        ids[slot] ? [`${slot}/${ids[slot]}.png`] : []
      )
    )
  } catch {
    console.error("새 공급자 이미지 정리 실패")
  }
}

export async function uploadImages(input: Partial<SupplierImages>) {
  const parsed = changes.parse(input)
  const ids: Partial<ImageIds> = {}
  try {
    for (const slot of imageSlots) {
      const value = parsed[slot]
      if (value === undefined) continue
      if (value === null) {
        ids[slot] = null
        continue
      }
      const png = await verifiedPng(slot, value)
      const id = randomUUID()
      const { error } = await bucket().upload(
        `${slot}/${id}.png`,
        Buffer.from(png.slice(pngPrefix.length), "base64"),
        { contentType: "image/png", upsert: false }
      )
      if (error) throw new Error("이미지 업로드 실패")
      ids[slot] = id
    }
    return ids
  } catch (error) {
    await removeUploads(ids)
    throw error
  }
}

// 공통 설정, 발행 사본과 휴지통 어느 곳에도 쓰이지 않는 등록 버전만 정리합니다.
export async function pruneImages() {
  try {
    const client = createAdminClient()
    const { data, error } = await client.rpc("unused_supplier_images")
    if (error) throw new Error()
    const paths = data.map((row) => row.path)
    if (paths.some((path) => !/^(logo|seal)\/[a-f0-9-]{36}\.png$/.test(path)))
      throw new Error()
    await removeFiles(paths)
  } catch {
    console.error("미사용 공급자 이미지 정리 실패")
  }
}
