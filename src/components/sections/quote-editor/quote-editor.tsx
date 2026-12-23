"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { FormProvider, useForm, type FieldPath } from "react-hook-form"
import { toast } from "sonner"
import { useBoolean } from "usehooks-ts"

import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { useQuoteDraft } from "@/hooks/use-quote-draft"
import {
  checkForExport,
  checkForPublish,
  checkForSave,
} from "@/lib/quote/check"
import type { QuoteFieldIssue, QuoteFormValues } from "@/lib/quote/types"
import {
  publishQuoteAction,
  saveQuoteAction,
  unpublishQuoteAction,
} from "@/lib/quote-store/actions"
import type { SupplierImages } from "@/lib/supplier-images"
import { supplierSchema, type Supplier } from "@/lib/validations/quote"

import { DraftRestoreNotice } from "./draft-restore-notice"
import { EditorHeader, type EditorStatus } from "./editor-header"
import { InfoPanel } from "./info-panel"
import { MissingFieldsDialog } from "./missing-fields-dialog"
import { overviewNames } from "./overview-card"
import { PlanTabs } from "./plan-tabs"
import { UnpublishDialog } from "./unpublish-dialog"

export type { QuoteFormValues } from "@/lib/quote/types"

type QuoteEditorProps = EditorStatus & {
  id: string
  updatedAt: string
  documentNumber: string | null
  alias: string
  supplier: Supplier
  images: SupplierImages
  defaultValues: QuoteFormValues
}

export function QuoteEditor({
  id,
  status,
  sharePath,
  updatedAt,
  documentNumber,
  alias,
  supplier,
  images,
  defaultValues,
}: QuoteEditorProps) {
  const { newDraft, finishDraft } = useQuotePreviews()
  const published = status === "published"
  const suggestedTitle =
    newDraft?.id === id && !defaultValues.title
      ? newDraft.suggestedTitle
      : undefined
  const form = useForm<QuoteFormValues>({
    defaultValues: suggestedTitle
      ? { ...defaultValues, title: suggestedTitle }
      : defaultValues,
  })
  const draft = useQuoteDraft(form, id, status, defaultValues, updatedAt)
  const hasRecovery = !!draft.recovery
  const overviewEdit = useBoolean(!published && !defaultValues.title.trim())
  const supplierEdit = useBoolean()
  const unpublishDialog = useBoolean()
  const [pending, startTransition] = useTransition()
  const [issues, setIssues] = useState<QuoteFieldIssue[]>([])
  const [overviewKey, setOverviewKey] = useState(0)
  const [tabs, setTabs] = useState({ key: 0, index: 0 })

  const [exporting, setExporting] = useState(false)
  const readSupplier = useRef<(() => Supplier) | null>(null)
  const actionRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(false)

  // 비활성화되거나 사라진 버튼에서 포커스가 빠진 경우에만 다음 작업으로 이어 줍니다.
  useEffect(() => {
    if (pending) {
      returnFocus.current = true
      return
    }
    if (!returnFocus.current) return
    returnFocus.current = false
    if (issues.length) return
    const frame = requestAnimationFrame(() => {
      if (document.activeElement === document.body) actionRef.current?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [pending, issues.length, hasRecovery])

  function showFirstField() {
    const { path, message } = issues[0] ?? {}
    setIssues([])
    if (!path) return

    const plan = /^plans\.(\d+)\.items/.exec(path)
    if (plan) {
      // 접힌 구분이나 다른 안에 있는 행까지 펼친 뒤 포커스를 옮깁니다.
      setTabs((prev) => ({ key: prev.key + 1, index: Number(plan[1]) }))
    } else if (path === "supplier.companyName") {
      supplierEdit.setTrue()
    } else {
      overviewEdit.setTrue()
    }
    requestAnimationFrame(() => {
      if (path.endsWith(".items")) {
        document
          .getElementById(message ? "plan-calculation-error" : "add-category")
          ?.focus()
      } else if (path.endsWith(".category"))
        document.getElementById("assign-category")?.focus()
      else if (path === "supplier.companyName")
        document.getElementById("supplier-companyName")?.focus()
      else if (path.endsWith(".manualAmount"))
        document.getElementById(path)?.focus()
      else form.setFocus(path as FieldPath<QuoteFormValues>)
    })
  }

  function restore() {
    if (!draft.recovery) return
    returnFocus.current = true
    draft.restore()
    setTabs((prev) => ({ key: prev.key + 1, index: 0 }))
    setOverviewKey((key) => key + 1)
    overviewEdit.setValue(draft.recovery.editOverview)
    toast.success("이 브라우저에 보관한 내용을 불러왔습니다.")
  }

  function submit(mode: "save" | "publish") {
    if (pending || published) return
    const publish = mode === "publish"
    // 공급자 정보는 별도 저장이므로 편집 중인 값을 버리거나 이전 정보로 발행하지 않습니다.
    if (publish && supplierEdit.value) {
      toast.info("공급자 정보 수정을 저장하거나 취소한 뒤 발행해 주세요.")
      document.getElementById("supplier-companyName")?.focus()
      return
    }
    const values = form.getValues()
    const check = publish
      ? checkForPublish(values, supplier)
      : checkForSave(values)
    if (!check.ok) {
      if (overviewEdit.value) void form.trigger(overviewNames)
      setIssues(check.fields)
      return
    }

    startTransition(async () => {
      const failed = () => {
        toast.error(
          publish
            ? "견적을 발행하지 못했습니다. 입력한 내용은 그대로 남아 있습니다."
            : "견적을 저장하지 못했습니다. 입력한 내용은 그대로 남아 있습니다."
        )
      }
      try {
        const result = publish
          ? await publishQuoteAction(id, values)
          : await saveQuoteAction(id, values)
        if (!result.ok) {
          if (result.reason === "failed") return failed()
          setIssues(result.fields)
          return
        }
        form.reset(values)
        draft.clear()
        finishDraft(id)
        overviewEdit.setFalse()
        toast.success(
          publish ? "견적을 발행했습니다." : "견적을 임시저장했습니다."
        )
      } catch {
        failed()
      }
    })
  }

  async function exportExcel() {
    if (pending || exporting) return
    const values = form.getValues()
    const check = checkForExport(values)
    if (!check.ok) {
      setIssues(check.fields)
      return
    }
    const editingSupplier = readSupplier.current?.()
    if (editingSupplier) {
      const result = supplierSchema.safeParse(editingSupplier)
      if (!result.success) {
        toast.error("공급자 정보의 번호에는 숫자와 하이픈(-)만 입력해 주세요.")
        document
          .getElementById(
            "supplier-" + result.error.issues[0].path[0].toString()
          )
          ?.focus()
        return
      }
    }

    setExporting(true)
    try {
      const response = await fetch(`/quotes/${id}/excel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          published ? { status } : { status, values, supplier: editingSupplier }
        ),
      })
      if (response.status === 409) {
        toast.error("견적의 발행 상태가 바뀌었습니다. 다시 열어 확인해 주세요.")
        return
      }
      if (!response.ok) throw new Error()
      const name = response.headers
        .get("Content-Disposition")
        ?.split("filename*=UTF-8''")[1]
      const link = document.createElement("a")
      link.download = name ? decodeURIComponent(name) : "견적서.xlsx"
      const url = URL.createObjectURL(await response.blob())
      link.href = url
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch {
      toast.error(
        "Excel 파일을 내려받지 못했습니다. 입력한 내용은 그대로 남아 있습니다."
      )
    } finally {
      setExporting(false)
    }
  }

  function unpublish() {
    if (!published || pending) return
    startTransition(async () => {
      const result = await unpublishQuoteAction(id).catch(() => null)
      if (!result?.ok) {
        toast.error("발행을 취소하지 못했습니다. 다시 시도해 주세요.")
        return
      }
      unpublishDialog.setFalse()
      toast.success("발행을 취소했습니다. 견적을 수정할 수 있습니다.")
    })
  }

  return (
    <FormProvider {...form}>
      <EditorHeader
        logo={images.logo}
        actionRef={actionRef}
        status={status}
        sharePath={sharePath}
        pending={pending}
        exporting={exporting}
        onExport={exportExcel}
        onSave={() => submit("save")}
        onPublish={() => submit("publish")}
        onUnpublish={unpublishDialog.setTrue}
      />
      <form
        className="@container flex flex-1 flex-col gap-5 rounded-b-2xl bg-background/60 p-4 lg:p-6"
        onSubmit={(event) => event.preventDefault()}
        aria-busy={pending}
        inert={pending}
      >
        {draft.storageUnavailable && (
          <p
            role="status"
            className="rounded-xl border border-warning/25 bg-warning/10 px-4 py-3 text-sm break-keep"
          >
            이 브라우저에 변경 내용을 보관할 수 없습니다. 화면을 떠나기 전에
            상단 임시저장을 눌러 주세요.
          </p>
        )}
        {draft.recovery && (
          <DraftRestoreNotice
            disabled={pending}
            serverChanged={draft.recovery.serverChanged}
            onRestore={restore}
            onDiscard={() => {
              returnFocus.current = true
              draft.discard()
            }}
          />
        )}
        <InfoPanel
          overviewKey={overviewKey}
          quoteId={id}
          alias={alias}
          supplier={supplier}
          seal={images.seal}
          documentNumber={documentNumber}
          disabled={published}
          overviewEdit={overviewEdit}
          supplierEdit={supplierEdit}
          readSupplier={readSupplier}
        />
        <PlanTabs
          key={overviewKey}
          tableKey={tabs.key}
          index={tabs.index}
          setIndex={(index) => setTabs((prev) => ({ ...prev, index }))}
          pending={pending}
          disabled={published}
        />
      </form>
      <MissingFieldsDialog
        open={issues.length > 0}
        fields={issues}
        onConfirm={showFirstField}
      />
      <UnpublishDialog
        open={unpublishDialog.value}
        onOpenChange={unpublishDialog.setValue}
        onConfirm={unpublish}
        pending={pending}
      />
    </FormProvider>
  )
}
