"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Building2, LoaderCircle, Phone, Save } from "lucide-react"
import { useEffect, useRef } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { useSupplier } from "@/components/providers/supplier-provider"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { SaveResult } from "@/lib/quote/types"
import { supplierSchema, type Supplier } from "@/lib/validations/quote"

import { companyFields, contactFields, SupplierFields } from "./supplier-fields"
import { SupplierPreview } from "./supplier-preview"

export function SupplierForm({
  supplier,
  saveAction,
}: {
  supplier: Supplier
  saveAction: (supplier: Supplier) => Promise<SaveResult>
}) {
  const { supplier: currentSupplier, setSupplier } = useSupplier(supplier)
  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty, isSubmitting },
  } = useForm<Supplier>({
    defaultValues: currentSupplier,
    resolver: zodResolver(supplierSchema),
  })

  const saveButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)

  // 저장 중 비활성화로 초점이 사라진 경우에만 복원합니다.
  useEffect(() => {
    if (isSubmitting || !restoreFocus.current) return
    restoreFocus.current = false
    if (document.activeElement === document.body) {
      saveButton.current?.focus({ preventScroll: true })
    }
  }, [isSubmitting])

  async function save(values: Supplier) {
    restoreFocus.current = true
    try {
      const result = await saveAction(values)
      if (result.ok) {
        setSupplier(values)
        reset(values)
        toast.success("공급자 정보를 저장했습니다.", {
          description: "새로고침하면 예시 정보로 돌아갑니다.",
        })
        return
      }
    } catch {
      // 연결에 실패해도 수정한 값을 보존합니다.
    }
    toast.error(
      "저장하지 못했습니다. 입력한 내용을 확인하고 다시 시도해 주세요."
    )
  }

  return (
    <div className="@container flex-1 rounded-b-2xl bg-background/70 p-4 lg:px-6 lg:py-5">
      <div className="mx-auto grid max-w-6xl items-start gap-5 @min-[45rem]:grid-cols-[minmax(0,1.65fr)_minmax(19rem,1fr)] @min-[55rem]:gap-6 @min-[65rem]:gap-8">
        <Card className="@container gap-0 rounded-2xl py-0 shadow-xs">
          <form
            onSubmit={(event) => handleSubmit(save)(event)}
            aria-busy={isSubmitting}
            aria-label="공급자 정보 설정"
            aria-describedby="supplier-notice"
            method="post"
            noValidate
          >
            <fieldset
              disabled={isSubmitting}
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
                  저장하면 모든 견적에 적용됩니다.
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
            </fieldset>
            <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-background/50 px-5 py-3 @md:px-6">
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={!isDirty || isSubmitting}
                onClick={() => reset(currentSupplier)}
              >
                변경 취소
              </Button>
              <Button
                ref={saveButton}
                type="submit"
                size="lg"
                disabled={isSubmitting}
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
        <SupplierPreview control={control} />
      </div>
    </div>
  )
}
