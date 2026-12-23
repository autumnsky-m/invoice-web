import { ImagePlus, Images, RefreshCw, Trash2, Upload } from "lucide-react"
import Image from "next/image"
import { useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { photoFileError, profilePhotoTypes } from "@/lib/profile-photo"
import {
  imageLimits,
  imageSlots,
  type ImageSlot,
  type SupplierImages,
} from "@/lib/supplier-images"

const labels = { logo: "회사 로고", seal: "회사 도장" }

async function prepareImage(file: File, slot: ImageSlot) {
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const message = photoFileError(file, header)
  if (message) throw new Error(message)
  const bitmap = await createImageBitmap(file)
  try {
    const limits = imageLimits[slot]
    const scale = Math.min(
      1,
      limits.width / bitmap.width,
      limits.height / bitmap.height
    )
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext("2d")
    if (!context) throw new Error("이미지를 처리하지 못했습니다.")
    context.imageSmoothingQuality = "high"
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL("image/png")
  } finally {
    bitmap.close()
  }
}

type Props = {
  images: SupplierImages
  suggested: boolean
  onChange: (slot: ImageSlot, image: string | null) => void
  onBusy: (busy: boolean) => void
}

export function SupplierImageFields({
  images,
  suggested,
  onChange,
  onBusy,
}: Props) {
  const inputs = useRef<Partial<Record<ImageSlot, HTMLInputElement | null>>>({})
  const [error, setError] = useState("")
  async function select(slot: ImageSlot, file: File) {
    onBusy(true)
    setError("")
    try {
      onChange(slot, await prepareImage(file, slot))
    } catch (e) {
      setError(
        e instanceof Error && !(e instanceof DOMException)
          ? e.message
          : "이미지를 읽을 수 없습니다. 다른 파일을 선택해 주세요."
      )
    } finally {
      onBusy(false)
    }
  }
  return (
    <section className="space-y-3 border-t pt-4">
      <h2 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
        <span className="grid size-8 place-items-center rounded-lg bg-accent text-primary">
          <Images className="size-4" aria-hidden />
        </span>
        회사 로고 및 도장
        <span className="text-xs font-medium text-muted-foreground">선택</span>
      </h2>
      <div className="grid gap-3 @sm:grid-cols-2">
        {imageSlots.map((slot) => {
          const image = images[slot]
          const label = labels[slot]
          return (
            <div
              className="min-w-0 rounded-xl border bg-background/40 p-3"
              key={slot}
            >
              <div className="mb-2 flex min-h-6 flex-wrap items-center justify-between gap-1">
                <h3 className="text-sm font-semibold">{label}</h3>
                {slot === "seal" && suggested && (
                  <span className="rounded bg-accent px-2 py-1 text-xs font-medium text-primary">
                    저장 전 확인
                  </span>
                )}
              </div>
              <div className="flex h-24 items-center justify-center rounded-lg border border-dashed bg-white">
                {image ? (
                  <Image
                    unoptimized
                    src={image}
                    alt={label + " 미리보기"}
                    width={160}
                    height={76}
                    className="h-[76px] max-w-[85%] object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-xs text-muted-foreground">
                    <ImagePlus aria-hidden className="size-5" />
                    등록된 이미지가 없습니다
                  </div>
                )}
              </div>
              <input
                hidden
                type="file"
                aria-label={label + " 파일"}
                accept={profilePhotoTypes}
                ref={(el) => {
                  inputs.current[slot] = el
                }}
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ""
                  if (file) void select(slot, file)
                }}
              />
              <div className="mt-2.5 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  aria-label={label + (image ? " 변경" : " 등록")}
                  onClick={() => inputs.current[slot]?.click()}
                >
                  {image ? <RefreshCw aria-hidden /> : <Upload aria-hidden />}
                  {image ? "변경" : "이미지 등록"}
                </Button>
                {image && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-muted-foreground hover:text-destructive"
                    aria-label={label + " 삭제"}
                    onClick={() => {
                      setError("")
                      onChange(slot, null)
                    }}
                  >
                    <Trash2 aria-hidden />
                    삭제
                  </Button>
                )}
              </div>
            </div>
          )
        })}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="space-y-1 text-xs leading-5 break-keep text-muted-foreground">
        <p>PNG·JPG·WebP, 파일당 5MB 이하. 배경이 투명한 PNG를 권장합니다.</p>
        {suggested && (
          <p className="font-medium text-primary">
            기존 견적서에서 가져온 도장입니다. 확인 후 저장하면 작성 중인
            견적부터 적용됩니다.
          </p>
        )}
        <p>
          저장한 로고와 도장은 견적 작성 화면과 발행 전 Excel에도 표시됩니다.
          이미 발행한 견적은 발행 당시 이미지를 유지합니다.
        </p>
        <p>공유 링크나 내려받은 문서에서 이미지를 복사할 수 있습니다.</p>
      </div>
    </section>
  )
}
