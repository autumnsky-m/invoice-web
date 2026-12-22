import { zodResolver } from "@hookform/resolvers/zod"
import { Building2, Info } from "lucide-react"
import { useForm } from "react-hook-form"

import { SupplierFields } from "@/components/forms/supplier-fields"
import { useSupplier } from "@/components/providers/supplier-provider"
import { Button } from "@/components/ui/button"
import { supplierSchema, type Supplier } from "@/lib/validations/quote"

export function SupplierCard({
  supplier,
  onClose,
}: {
  supplier: Supplier
  onClose: () => void
}) {
  const { supplier: currentSupplier, setSupplier } = useSupplier(supplier)
  // 공급자 입력은 견적 폼의 변경 상태와 분리하고 저장할 때만 공유합니다.
  const { control, handleSubmit } = useForm<Supplier>({
    resolver: zodResolver(supplierSchema),
    defaultValues: currentSupplier,
  })

  return (
    <div className="grid min-w-0 gap-5">
      <h2 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
        <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-primary">
          <Building2 className="size-4.5" aria-hidden />
        </span>
        공급자 정보
      </h2>
      <SupplierFields control={control} />
      <p
        id="supplier-save-note"
        className="flex items-start gap-2 rounded-lg bg-accent/60 px-3 py-2.5 text-sm leading-5 break-keep text-accent-foreground"
      >
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        저장하면 모든 견적에 반영됩니다. 새로고침하면 원래 정보로 돌아갑니다.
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
          type="button"
          size="lg"
          aria-label="공급자 정보 저장"
          aria-describedby="supplier-save-note"
          onClick={handleSubmit((values) => {
            setSupplier(values)
            onClose()
          })}
        >
          저장
        </Button>
      </div>
    </div>
  )
}
