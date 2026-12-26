import { useImperativeHandle } from "react"
import { Building2, Info } from "lucide-react"

import {
  SupplierFields,
  supplierFields,
} from "@/components/forms/supplier-fields"
import { Button } from "@/components/ui/button"
import { supplierSaveNotice, useSupplierForm } from "@/hooks/use-supplier-form"
import type { SupplierImages } from "@/lib/supplier-images"
import type { Supplier } from "@/lib/validations/quote"

import { SupplierIdentity } from "./document-number"

export function SupplierCard({
  supplier,
  supplierRevision,
  onSupplierSaved,
  seal,
  documentNumber,
  readSupplier,
  onClose,
}: {
  supplier: Supplier
  supplierRevision: number
  onSupplierSaved: (
    supplier: Supplier,
    version: number,
    images?: SupplierImages
  ) => void
  seal: string | null
  documentNumber: string | null
  readSupplier: React.Ref<() => Supplier>
  onClose: () => void
}) {
  const { control, getValues, submit, isSubmitting, saveButton } =
    useSupplierForm(
      supplier,
      supplierRevision,
      (value, version) => {
        onSupplierSaved(value, version)
        onClose()
      },
      undefined,
      // 최신 값을 작성 화면에도 반영하되 카드는 열어 둔 채 다시 확인받습니다.
      (latest) =>
        onSupplierSaved(latest.supplier, latest.supplierRevision, latest.images)
    )

  useImperativeHandle(readSupplier, () => () => getValues(), [getValues])

  return (
    <fieldset
      disabled={isSubmitting}
      aria-busy={isSubmitting}
      className="grid min-w-0 gap-5"
    >
      <h2 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
        <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-primary">
          <Building2 className="size-4.5" aria-hidden />
        </span>
        공급자 정보
      </h2>
      <div className="grid min-w-0 gap-3">
        <SupplierIdentity documentNumber={documentNumber} seal={seal}>
          <SupplierFields
            control={control}
            names={supplierFields.slice(0, 2)}
          />
        </SupplierIdentity>
        <SupplierFields control={control} names={supplierFields.slice(2)} />
      </div>
      <p
        id="supplier-save-note"
        className="flex items-start gap-2 rounded-lg bg-accent/60 px-3 py-2.5 text-sm leading-5 break-keep text-accent-foreground"
      >
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        {supplierSaveNotice}
      </p>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          size="lg"
          variant="outline"
          aria-label="공급자 정보 취소"
          onClick={onClose}
        >
          취소
        </Button>
        <Button
          ref={saveButton}
          type="button"
          size="lg"
          aria-label="공급자 정보 저장"
          aria-describedby="supplier-save-note"
          onClick={submit}
        >
          {isSubmitting ? "저장 중" : "저장"}
        </Button>
      </div>
    </fieldset>
  )
}
