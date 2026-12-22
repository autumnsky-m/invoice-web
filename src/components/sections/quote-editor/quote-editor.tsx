"use client"

import { Trash2 } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState, useTransition } from "react"
import { FormProvider, useForm, type FieldPath } from "react-hook-form"
import { toast } from "sonner"
import { useBoolean } from "usehooks-ts"

import { EmptyState } from "@/components/common/empty-state"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { useSupplier } from "@/components/providers/supplier-provider"
import { buttonVariants } from "@/components/ui/button"
import { calculatePlan } from "@/lib/quote/calculate"
import { quoteLabels } from "@/lib/quote/labels"
import { toQuoteListRow } from "@/lib/quote/list"
import type {
  PublishResult,
  QuoteFormValues,
  SaveResult,
} from "@/lib/quote/types"
import type { QuotePreview } from "@/lib/quote/trash"
import type { Supplier } from "@/lib/validations/quote"

import { DraftRestoreNotice } from "./draft-restore-notice"
import { EditorHeader, type EditorStatus } from "./editor-header"
import { InfoPanel } from "./info-panel"
import { MissingFieldsDialog } from "./missing-fields-dialog"
import { overviewLabels, overviewNames } from "./overview-card"
import { PlanTabs } from "./plan-tabs"
import { UnpublishDialog } from "./unpublish-dialog"

export type { QuoteFormValues } from "@/lib/quote/types"

type MissingFields = Extract<SaveResult, { reason: "missing" }>["fields"]
type QuoteDocument = EditorStatus & { documentNumber: string | null }
type QuoteEditorProps = QuoteDocument & {
  id: string
  supplier: Supplier
  defaultValues: QuoteFormValues
  restorableValues: QuoteFormValues | null
  saveAction: (id: string, values: QuoteFormValues) => Promise<SaveResult>
  publishAction: (id: string, values: QuoteFormValues) => Promise<PublishResult>
  unpublishAction: (id: string) => Promise<SaveResult>
}

export function QuoteEditor(props: QuoteEditorProps) {
  const { changes, trash } = useQuotePreviews()
  const preview = changes.get(props.id)
  if (preview !== null)
    return <ActiveQuoteEditor {...props} preview={preview} />

  const batch = trash.find((item) =>
    item.quotes.some(({ row }) => row.id === props.id)
  )
  return (
    <>
      <OperatorPageHeader title="견적 작성" />
      <EmptyState
        icon={Trash2}
        className="m-5 min-h-80 rounded-2xl border-solid bg-card px-5 break-keep"
        title={batch ? "휴지통으로 이동한 견적입니다" : "삭제된 견적입니다"}
        description={
          batch
            ? "휴지통에서 복원한 후 다시 열 수 있습니다."
            : "프로젝트에서 다른 견적을 선택해 주세요."
        }
        action={
          batch ? (
            <Link
              href={batch.folder ? `/trash?folder=${batch.id}` : "/trash"}
              className={buttonVariants({ variant: "outline" })}
            >
              휴지통으로 이동
            </Link>
          ) : (
            <Link
              href="/quotes"
              className={buttonVariants({ variant: "outline" })}
            >
              프로젝트로 이동
            </Link>
          )
        }
      />
    </>
  )
}

function ActiveQuoteEditor({
  preview,
  id,
  status,
  sharePath,
  documentNumber,
  supplier,
  defaultValues,
  restorableValues,
  saveAction,
  publishAction,
  unpublishAction,
}: QuoteEditorProps & { preview: QuotePreview | undefined }) {
  const { save } = useQuotePreviews()
  const initialValues =
    preview?.values ??
    (preview
      ? {
          ...defaultValues,
          title: preview.suggestedTitle ?? defaultValues.title,
          issueDate: preview.row.issueDate,
        }
      : defaultValues)
  const form = useForm<QuoteFormValues>({ defaultValues: initialValues })
  const { supplier: currentSupplier } = useSupplier(supplier)
  const quote: QuoteDocument = preview
    ? {
        status: preview.row.status,
        documentNumber: preview.row.documentNumber,
        sharePath: preview.sharePath,
      }
    : { status, sharePath, documentNumber }

  function savePreview(values: QuoteFormValues, next: QuoteDocument) {
    save({
      row: toQuoteListRow({
        ...values,
        id,
        status: next.status,
        documentNumber: next.documentNumber,
      }),
      values: structuredClone(values),
      copiedTitle: preview?.copiedTitle,
      sharePath: next.sharePath,
    })
  }
  const published = quote.status === "published"
  const overviewEdit = useBoolean(
    !published && (!initialValues.title.trim() || !!preview?.suggestedTitle)
  )
  const supplierEdit = useBoolean()
  const unpublish = useBoolean()
  const [pending, startTransition] = useTransition()
  const [recovery, setRecovery] = useState(preview ? null : restorableValues)
  const [missing, setMissing] = useState<MissingFields>([])
  const [tabs, setTabs] = useState({ key: 0, index: 0 })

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
    if (missing.length || unpublish.value) return
    const frame = requestAnimationFrame(() => {
      if (document.activeElement === document.body) actionRef.current?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [pending, recovery, missing.length, unpublish.value])

  function dismissRecovery() {
    returnFocus.current = true
    setRecovery(null)
  }

  function showFirstField() {
    const path = missing[0]?.path
    setMissing([])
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
      if (path.endsWith(".items"))
        document.getElementById("add-category")?.focus()
      else if (path === "supplier.companyName")
        document.getElementById("supplier-companyName")?.focus()
      else form.setFocus(path as FieldPath<QuoteFormValues>)
    })
  }

  function restore() {
    if (!recovery) return
    form.reset(recovery, { keepDefaultValues: true })
    setTabs((prev) => ({ key: prev.key + 1, index: 0 }))
    overviewEdit.setFalse()
    dismissRecovery()
    toast.success("임시저장한 내용을 불러왔습니다.")
  }

  function submit(publish: boolean) {
    if (pending || published) return
    if (publish && supplierEdit.value) {
      toast.info("공급자 정보 수정을 저장하거나 취소한 뒤 발행해 주세요.")
      return
    }
    startTransition(async () => {
      const values = form.getValues()
      const failed = () => {
        toast.error(
          "견적을 저장하지 못했습니다. 입력한 내용은 그대로 남아 있습니다."
        )
      }
      try {
        // 이미 화면에 표시된 행사 입력 오류를 예시 응답과 같은 창에 안내합니다.
        const fields: MissingFields = []
        if (overviewEdit.value && !(await form.trigger(overviewNames))) {
          for (const path of overviewNames) {
            if (form.getFieldState(path).invalid)
              fields.push({ path, label: overviewLabels[path] })
          }
        }
        const result: PublishResult = publish
          ? await publishAction(id, values)
          : await saveAction(id, values)
        if (!result.ok && result.reason === "missing") {
          const displayed = new Set(fields.map(({ path }) => path))
          fields.push(
            ...result.fields.filter(({ path }) => !displayed.has(path))
          )
        }
        if (publish && !currentSupplier.companyName.trim()) {
          fields.push({
            path: "supplier.companyName",
            label: `공급자 ${quoteLabels.supplier.companyName}`,
          })
        }
        if (fields.length) {
          setMissing(fields)
          return
        }
        if (!result.ok) return failed()
        for (const plan of values.plans) {
          const { error } = calculatePlan(plan.items, values)
          if (error) {
            toast.error(`${plan.name} · ${error}`)
            return
          }
        }
        if (publish) {
          if (!result.documentNumber || !result.shareToken) return failed()
          savePreview(values, {
            status: "published",
            documentNumber: result.documentNumber,
            sharePath: `/q/${result.shareToken}`,
          })
        } else savePreview(values, quote)
        form.reset(values)
        overviewEdit.setFalse()
        setRecovery(null)
        toast.success(
          publish ? "견적을 발행했습니다." : "견적을 임시저장했습니다.",
          {
            description: "새로고침하면 예시 상태로 돌아갑니다.",
          }
        )
      } catch {
        failed()
      }
    })
  }

  function cancelPublication() {
    if (pending || !published) return
    startTransition(async () => {
      try {
        const result = await unpublishAction(id)
        if (result.ok) {
          savePreview(form.getValues(), {
            status: "draft",
            documentNumber: quote.documentNumber,
            sharePath: null,
          })
          unpublish.setFalse()
          toast.success("발행을 취소했습니다. 문서번호는 유지됩니다.")
          return
        }
      } catch {
        // 통신 오류도 같은 안내를 표시하고 발행 상태를 유지합니다.
      }
      toast.error("발행을 취소하지 못했습니다. 다시 시도해 주세요.")
    })
  }

  return (
    <FormProvider {...form}>
      <EditorHeader
        actionRef={actionRef}
        status={quote.status}
        sharePath={quote.sharePath}
        pending={pending}
        onSave={() => submit(false)}
        onPublish={() => submit(true)}
        onUnpublish={unpublish.setTrue}
      />
      <form
        className="@container flex flex-1 flex-col gap-5 rounded-b-2xl bg-background/60 p-4 lg:p-6"
        onSubmit={(event) => event.preventDefault()}
        aria-busy={pending}
        inert={pending}
      >
        {recovery && !published && (
          <DraftRestoreNotice
            disabled={pending}
            onRestore={restore}
            onDiscard={dismissRecovery}
          />
        )}
        <InfoPanel
          quoteId={id}
          supplier={currentSupplier}
          documentNumber={quote.documentNumber}
          disabled={published}
          overviewEdit={overviewEdit}
          supplierEdit={supplierEdit}
        />
        <PlanTabs
          key={tabs.key}
          initialIndex={tabs.index}
          disabled={published}
        />
      </form>
      <MissingFieldsDialog
        open={missing.length > 0}
        fields={missing}
        onConfirm={showFirstField}
      />
      <UnpublishDialog
        open={unpublish.value}
        onOpenChange={unpublish.setValue}
        onConfirm={cancelPublication}
        pending={pending}
      />
    </FormProvider>
  )
}
