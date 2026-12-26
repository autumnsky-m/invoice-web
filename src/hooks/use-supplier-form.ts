import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { useUnsavedGuard } from "@/hooks/use-unsaved-guard"
import { actionFallback } from "@/lib/action-fallback"
import { quoteLabels } from "@/lib/quote/labels"
import { mergeSupplier } from "@/lib/quote/supplier-merge"
import {
  latestSupplierAction,
  saveSupplierAction,
} from "@/lib/quote-store/actions"
import type { SupplierImages } from "@/lib/supplier-images"
import { supplierSchema, type Supplier } from "@/lib/validations/quote"

export const supplierSaveNotice =
  "작성 중인 견적에 적용되며 발행한 견적은 바뀌지 않습니다."

export type LatestSupplier = NonNullable<
  Awaited<ReturnType<typeof latestSupplierAction>>
>

// 공통 공급자 정보는 견적 폼의 변경 상태와 복구본에 포함하지 않습니다.
export function useSupplierForm(
  supplier: Supplier,
  supplierRevision: number,
  onSaved?: (supplier: Supplier, revision: number) => void,
  images?: Partial<SupplierImages>,
  // 충돌로 받아 온 최신 값을 화면에 반영하고, 내 선택과 겹치는 이미지 이름을 돌려줍니다.
  onLatest?: (latest: LatestSupplier) => string[] | void
) {
  const {
    control,
    handleSubmit,
    getValues,
    setValue,
    reset,
    formState: { isDirty, isSubmitting },
  } = useForm<Supplier>({
    defaultValues: supplier,
    resolver: zodResolver(supplierSchema),
  })
  useUnsavedGuard(isDirty)

  const [expected, setExpected] = useState(supplierRevision)
  // 이 화면의 입력이 출발한 저장값입니다. 무엇을 직접 고쳤는지 이 값과 비교합니다.
  const [base, setBase] = useState(supplier)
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

  async function mergeLatest() {
    const latest = await latestSupplierAction().catch(actionFallback(null))
    if (!latest) {
      toast.error(
        "다른 팀원이 공급자 정보를 변경했습니다. 입력 내용은 유지됩니다. 연결을 확인한 뒤 다시 저장해 주세요."
      )
      return
    }
    const mine = getValues()
    const { edited, overlap } = mergeSupplier(base, mine, latest.supplier)
    reset(latest.supplier)
    for (const key of edited)
      setValue(key, mine[key], { shouldDirty: true, shouldTouch: true })
    setBase(latest.supplier)
    setExpected(latest.supplierRevision)
    const overlapped = [
      ...overlap.map(
        (key) =>
          `${quoteLabels.supplier[key]}(팀원 값: ${latest.supplier[key] || "없음"})`
      ),
      ...(onLatest?.(latest) ?? []),
    ]
    toast.warning(
      "다른 팀원이 공급자 정보를 먼저 바꿔 최신 내용을 불러왔습니다. 직접 고친 칸은 그대로입니다. 확인한 뒤 다시 저장해 주세요.",
      {
        description: overlapped.length
          ? `다른 팀원도 바꾼 항목: ${overlapped.join(", ")}. 저장하면 내 값으로 바뀝니다.`
          : undefined,
        duration: 15_000,
      }
    )
  }

  const submit = handleSubmit(async (values) => {
    const result = await saveSupplierAction(values, expected, images).catch(
      actionFallback(null)
    )
    if (result?.ok === false && result.reason === "supplier_conflict") {
      await mergeLatest()
      return
    }
    if (!result?.ok) {
      toast.error("공급자 정보를 저장하지 못했습니다. 다시 시도해 주세요.")
      return
    }
    reset(values)
    setBase(values)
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
