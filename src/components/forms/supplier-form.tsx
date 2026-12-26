"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { Building2, LoaderCircle, Phone, Save } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { supplierSaveNotice, useSupplierForm } from "@/hooks/use-supplier-form"
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard"
import type { SupplierImages } from "@/lib/supplier-images"
import { SupplierImageFields } from "./supplier-images"
import type { Supplier } from "@/lib/validations/quote"

import { companyFields, contactFields, SupplierFields } from "./supplier-fields"
import { SupplierPreview } from "./supplier-preview"

export function SupplierForm({
  supplier,
  supplierRevision,
  images,
  suggestedSeal,
}: {
  supplier: Supplier
  supplierRevision: number
  images: SupplierImages
  suggestedSeal: string | null
}) {
  const [busy, setBusy] = useState(false)
  const [edits, setEdits] = useState<Partial<SupplierImages>>({})
  const current = { ...images, seal: suggestedSeal ?? images.seal, ...edits }
  const changes: Partial<SupplierImages> = {}
  if (current.logo !== images.logo) changes.logo = current.logo
  if (suggestedSeal || current.seal !== images.seal) changes.seal = current.seal
  const imageDirty = Object.keys(changes).length > 0
  const router = useRouter()
  // 처음부터 채워 둔 도장 제안은 직접 바꾼 것이 아니므로 세지 않습니다.
  const shown = { ...images, seal: suggestedSeal ?? images.seal }
  useUnsavedGuard(
    (["logo", "seal"] as const).some(
      (slot) => slot in edits && edits[slot] !== shown[slot]
    )
  )
  const { control, submit, isDirty, isSubmitting, reset, saveButton } =
    useSupplierForm(
      supplier,
      supplierRevision,
      () => setEdits({}),
      imageDirty ? changes : undefined,
      (latest) => {
        const overlapped = (["logo", "seal"] as const).filter(
          (slot) => slot in edits && latest.images[slot] !== images[slot]
        )
        router.refresh()
        return overlapped.map((slot) => (slot === "logo" ? "로고" : "도장"))
      }
    )

  return (
    <div className="@container flex-1 rounded-b-2xl bg-background/70 p-4 lg:px-6 lg:py-5">
      <div className="mx-auto grid max-w-6xl items-start gap-5 @min-[45rem]:grid-cols-[minmax(0,1.65fr)_minmax(19rem,1fr)] @min-[55rem]:gap-6 @min-[65rem]:gap-8">
        <Card className="@container gap-0 rounded-2xl py-0 shadow-xs">
          <form
            onSubmit={busy ? (event) => event.preventDefault() : submit}
            aria-busy={isSubmitting}
            aria-label="공급자 정보 설정"
            aria-describedby="supplier-notice"
            method="post"
            noValidate
          >
            <fieldset
              disabled={isSubmitting || busy}
              className="min-w-0 space-y-4 p-5 @md:px-6"
            >
              <div className="space-y-2">
                <h2 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
                  <span className="grid size-8 place-items-center rounded-lg bg-accent text-primary">
                    <Building2 className="size-4.5" aria-hidden />
                  </span>
                  사업자 정보
                </h2>
                <p
                  id="supplier-notice"
                  className="text-sm leading-6 break-keep text-muted-foreground"
                >
                  {supplierSaveNotice}
                </p>
              </div>
              <SupplierFields control={control} names={companyFields} />
              <h2 className="flex items-center gap-2.5 border-t pt-4 text-lg font-semibold tracking-tight">
                <span className="grid size-8 place-items-center rounded-lg bg-accent text-primary">
                  <Phone className="size-4" aria-hidden />
                </span>
                연락처
              </h2>
              <SupplierFields control={control} names={contactFields} />
              <SupplierImageFields
                images={current}
                suggested={!!suggestedSeal && current.seal === suggestedSeal}
                onBusy={setBusy}
                onChange={(slot, value) =>
                  setEdits((previous) => ({ ...previous, [slot]: value }))
                }
              />
            </fieldset>
            <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-background/50 px-5 py-3 @md:px-6">
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={
                  (!isDirty && !Object.keys(edits).length) ||
                  isSubmitting ||
                  busy
                }
                onClick={() => {
                  reset()
                  setEdits({})
                }}
              >
                변경 취소
              </Button>
              <Button
                ref={saveButton}
                type="submit"
                size="lg"
                disabled={isSubmitting || busy}
                className="min-w-24 font-semibold"
                aria-describedby="supplier-notice"
              >
                {isSubmitting ? (
                  <LoaderCircle aria-hidden className="animate-spin" />
                ) : (
                  <Save aria-hidden />
                )}
                {isSubmitting ? "저장 중" : "저장"}
              </Button>
            </div>
          </form>
        </Card>
        <SupplierPreview control={control} images={current} />
      </div>
    </div>
  )
}
