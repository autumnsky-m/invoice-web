import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import type { SupplierImages } from "@/lib/supplier-images"
import { saveSupplierAction } from "@/lib/quote-store/actions"
import { supplierSchema, type Supplier } from "@/lib/validations/quote"

export const supplierSaveNotice =
  "작성 중인 견적에 적용되며 발행한 견적은 바뀌지 않습니다."

// 공통 공급자 정보는 견적 폼의 변경 상태와 복구본에 포함하지 않습니다.
export function useSupplierForm(
  supplier: Supplier,
  supplierRevision: number,
  onSaved?: (supplier: Supplier, revision: number) => void,
  images?: Partial<SupplierImages>
) {
  const {
    control,
    handleSubmit,
    getValues,
    reset,
    formState: { isDirty, isSubmitting },
  } = useForm<Supplier>({
    defaultValues: supplier,
    resolver: zodResolver(supplierSchema),
  })

  const [expected, setExpected] = useState(supplierRevision)
  const saveButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)

  // 다른 항목으로 이동하지 않은 경우에만 저장 버튼으로 초점을 돌립니다.
  useEffect(() => {
    if (isSubmitting) {
      restoreFocus.current = true
      return
    }
    if (!restoreFocus.current) return
    restoreFocus.current = false
    if (document.activeElement === document.body)
      saveButton.current?.focus({ preventScroll: true })
  }, [isSubmitting])

  const submit = handleSubmit(async (values) => {
    const result = await saveSupplierAction(values, expected, images).catch(
      () => null
    )
    if (result?.ok === false && result.reason === "supplier_conflict") {
      toast.error(
        "다른 팀원이 공급자 정보를 변경했습니다. 입력 내용은 유지됩니다. 새 탭에서 최신 정보를 확인해 주세요.",
        {
          action: {
            label: "최신 정보",
            onClick: () =>
              window.open("/supplier", "_blank", "noopener,noreferrer"),
          },
        }
      )
      return
    }
    if (!result?.ok) {
      toast.error("공급자 정보를 저장하지 못했습니다. 다시 시도해 주세요.")
      return
    }
    reset(values)
    toast.success("공급자 정보를 저장했습니다.")
    setExpected(result.revision)
    onSaved?.(values, result.revision)
  })

  return {
    control,
    getValues,
    isDirty,
    isSubmitting,
    submit,
    reset,
    saveButton,
  }
}
