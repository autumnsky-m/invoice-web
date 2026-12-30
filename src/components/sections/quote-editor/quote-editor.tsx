"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"
import {
  FormProvider,
  useForm,
  useFormState,
  type FieldPath,
} from "react-hook-form"
import { toast } from "sonner"
import { useBoolean } from "usehooks-ts"

import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { useQuoteDraft } from "@/hooks/use-quote-draft"
import { useQuotePresence } from "@/hooks/use-quote-presence"
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard"
import { actionFallback } from "@/lib/action-fallback"
import {
  checkForExport,
  checkForPublish,
  checkForSave,
} from "@/lib/quote/check"
import { toCustomerQuote } from "@/lib/quote/customer"
import {
  downloadQuote,
  type QuoteDownload,
  type QuoteFormat,
} from "@/lib/quote/download"
import {
  remoteChange,
  remoteChangeMessage,
  type QuoteLive,
  type RemoteChange,
} from "@/lib/quote/presence"
import type { QuoteFieldIssue, QuoteFormValues } from "@/lib/quote/types"
import {
  publishQuoteAction,
  saveCopyAction,
  saveQuoteAction,
  unpublishQuoteAction,
} from "@/lib/quote-store/actions"
import type { SupplierImages } from "@/lib/supplier-images"
import { supplierSchema, type Supplier } from "@/lib/validations/quote"

import { ConflictBanner } from "./conflict-banner"
import { DraftRestoreNotice } from "./draft-restore-notice"
import { EditorHeader, type EditorStatus } from "./editor-header"
import { InfoPanel } from "./info-panel"
import { MissingFieldsDialog } from "./missing-fields-dialog"
import { overviewNames } from "./overview-card"
import { PlanTabs } from "./plan-tabs"
import { QuotePreviewDialog, type Preview } from "./quote-preview-dialog"
import { UnpublishDialog } from "./unpublish-dialog"

export type { QuoteFormValues } from "@/lib/quote/types"

type QuoteEditorProps = EditorStatus & {
  id: string
  revision: number
  supplierRevision: number | null
  updatedAt: string
  documentNumber: string | null
  alias: string
  supplier: Supplier
  images: SupplierImages
  defaultValues: QuoteFormValues
  onReload: (revision: number) => void
}

export function QuoteEditor({
  id,
  status,
  sharePath,
  revision,
  supplierRevision: initialSupplierRevision,
  updatedAt,
  documentNumber,
  alias,
  supplier: initialSupplier,
  images: initialImages,
  defaultValues,
  onReload,
}: QuoteEditorProps) {
  const router = useRouter()
  const { memberId, newDraft, finishDraft } = useQuotePreviews()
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
  // 별칭 등 다른 작업으로 서버가 다시 렌더링되어도 작성 시작 시의 버전을 유지합니다.
  const [base, setBase] = useState({
    revision,
    updatedAt,
    values: defaultValues,
  })
  const [{ supplier, images, supplierRevision }, setSupplier] = useState({
    supplier: initialSupplier,
    images: initialImages,
    supplierRevision: initialSupplierRevision,
  })
  const [conflict, setConflict] = useState<"quote" | "supplier" | null>(null)
  const draft = useQuoteDraft(
    form,
    memberId,
    id,
    status,
    base.values,
    base.updatedAt
  )
  const hasRecovery = !!draft.recovery
  const overviewEdit = useBoolean(!published && !defaultValues.title.trim())
  const supplierEdit = useBoolean()
  const unpublishDialog = useBoolean()
  const [pending, startTransition] = useTransition()
  const [issues, setIssues] = useState<QuoteFieldIssue[]>([])
  const [overviewKey, setOverviewKey] = useState(0)
  const [tabs, setTabs] = useState({ key: 0, index: 0 })
  const [remote, setRemote] = useState<RemoteChange | null>(null)
  const [stale, setStale] = useState(false)
  const { isDirty } = useFormState({ control: form.control })
  useUnsavedGuard(isDirty)
  // 발행본은 잠그되, 불러온 복구본은 새 견적으로 남길 수 있게 고칠 수 있습니다.
  const locked = published && !stale
  // 렌더링을 기다리지 않고 이 화면이 만든 버전을 구별합니다.
  const knownRevision = useRef(revision)
  const writing = useRef(false)
  const presence = useQuotePresence(id, watch)

  const [exporting, setExporting] = useState<QuoteFormat | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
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

  function watch(live: QuoteLive) {
    // 저장하는 동안 받은 상태는 자신의 변경일 수 있어 건너뜁니다.
    if (writing.current) return
    const change = remoteChange(
      live,
      { revision: knownRevision.current, status },
      remote
    )
    if (!change) return
    draft.persist()
    setRemote(change)
    setConflict("quote")
    unpublishDialog.setFalse()
    // 알림은 다른 회원이 저장했을 때만 띄웁니다. 발행은 저장을 함께 합니다.
    if (
      !change.isSelf &&
      (change.kind === "saved" || change.kind === "published")
    )
      toast.info(remoteChangeMessage(change), { id: "remote-change" })
  }

  function restore() {
    if (!draft.recovery) return
    returnFocus.current = true
    draft.restore()
    setTabs((prev) => ({ key: prev.key + 1, index: 0 }))
    setOverviewKey((key) => key + 1)
    overviewEdit.setValue(draft.recovery.editOverview)
    if (draft.recovery.serverChanged) {
      setStale(true)
      setConflict("quote")
    }
    toast.success("이 브라우저에 보관한 내용을 불러왔습니다.")
  }

  function saveCopy() {
    if (pending) return
    // 새 견적으로 넘어가면 편집 중인 공급자 입력은 사라집니다.
    if (supplierEdit.value) {
      toast.info(
        "공급자 정보 수정을 저장하거나 취소한 뒤 새 견적으로 저장해 주세요."
      )
      return
    }
    const values = form.getValues()
    const check = checkForSave(values)
    if (!check.ok) {
      setIssues(check.fields)
      return
    }
    startTransition(async () => {
      const result = await saveCopyAction(values).catch(actionFallback(null))
      if (!result?.ok) {
        toast.error(
          "새 견적으로 저장하지 못했습니다. 입력한 내용은 그대로 남아 있습니다."
        )
        return
      }
      form.reset(values)
      // 아직 불러오지 않은 복구본은 새 견적에 담기지 않았으므로 남겨 둡니다.
      if (!draft.recovery) draft.clear()
      toast.success("내 내용을 새 견적으로 저장했습니다.")
      router.push(`/quotes/${result.id}`)
    })
  }

  function submit(mode: "save" | "publish") {
    if (pending || published || conflict === "quote") return
    const publish = mode === "publish"
    // 공급자 정보는 별도 저장이므로 편집 중인 값을 버리거나 이전 정보로 발행하지 않습니다.
    if (publish && conflict === "supplier") {
      document.getElementById("review-supplier")?.focus()
      return
    }
    if (publish && supplierEdit.value) {
      toast.info("공급자 정보 수정을 저장하거나 취소한 뒤 발행해 주세요.")
      document.getElementById("supplier-companyName")?.focus()
      return
    }
    const values = form.getValues()
    const check = publish
      ? checkForPublish(values, supplier)
      : checkForSave(values)
    // 저장된 법인명이 그 사이에 추가됐다면 서버가 최신 공급자를 먼저 보여 줍니다.
    if (
      !check.ok &&
      check.fields.some((field) => field.path !== "supplier.companyName")
    ) {
      if (overviewEdit.value) void form.trigger(overviewNames)
      setIssues(check.fields)
      return
    }

    writing.current = true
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
          ? supplierRevision === null
            ? null
            : await publishQuoteAction(
                id,
                values,
                base.revision,
                supplierRevision
              )
          : await saveQuoteAction(id, values, base.revision)
        if (!result) return failed()
        if (!result.ok) {
          if (result.reason === "failed") return failed()
          if (
            result.reason === "quote_conflict" ||
            result.reason === "supplier_conflict"
          ) {
            draft.persist()
            if (result.reason === "supplier_conflict") {
              setSupplier(result.latest)
              setConflict("supplier")
            } else {
              setConflict("quote")
              // 누가 바꿨는지 바로 확인합니다.
              writing.current = false
              void presence.refresh()
            }
            requestAnimationFrame(() =>
              document.getElementById("quote-conflict")?.focus()
            )
            return
          }
          if ("fields" in result) setIssues(result.fields)
          return
        }
        knownRevision.current = result.revision
        setBase({
          revision: result.revision,
          updatedAt: result.updatedAt,
          values,
        })
        form.reset(values)
        draft.clear()
        finishDraft(id)
        overviewEdit.setFalse()
        toast.success(
          publish ? "견적을 발행했습니다." : "견적을 임시저장했습니다."
        )
        if (publish) onReload(result.revision)
      } catch {
        failed()
      } finally {
        writing.current = false
      }
    })
  }

  function exportQuote(format: "preview" | "excel") {
    if (pending || exporting) return
    if (published && stale) {
      toast.info(
        "불러온 내용을 새 견적으로 저장한 뒤 미리보거나 내려받아 주세요."
      )
      return
    }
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

    const input: QuoteDownload = published
      ? { status }
      : { status, values, supplier: editingSupplier }
    if (format === "preview") {
      // 미리본 공급자 정보 그대로 내려받습니다.
      const shown = editingSupplier ?? supplier
      setPreview({
        open: true,
        quote: toCustomerQuote(
          values,
          shown,
          images,
          new Date(),
          documentNumber
        ),
        index: tabs.index,
        input: structuredClone(
          published
            ? { status, revision: base.revision }
            : {
                status,
                values,
                supplier: shown,
                supplierRevision: supplierRevision ?? undefined,
              }
        ),
      })
      return
    }

    void download(format, tabs.index, input)
  }

  async function download(
    format: QuoteFormat,
    index: number,
    input: QuoteDownload
  ) {
    if (exporting) return
    setExporting(format)
    try {
      const message = await downloadQuote(id, format, index, input)
      if (message) toast.error(message)
    } catch {
      const name = format === "pdf" ? "PDF" : "Excel"
      toast.error(
        name +
          " 파일을 내려받지 못했습니다. 입력한 내용은 그대로 남아 있습니다."
      )
    } finally {
      setExporting(null)
    }
  }

  function unpublish() {
    if (!published || pending) return
    writing.current = true
    startTransition(async () => {
      const result = await unpublishQuoteAction(id, base.revision).catch(
        () => null
      )
      if (result?.ok) knownRevision.current = result.revision
      writing.current = false
      if (result?.ok === false && result.reason === "quote_conflict") {
        unpublishDialog.setFalse()
        setConflict("quote")
        void presence.refresh()
        return
      }
      if (!result?.ok) {
        toast.error("발행을 취소하지 못했습니다. 다시 시도해 주세요.")
        return
      }
      unpublishDialog.setFalse()
      toast.success("발행을 취소했습니다. 견적을 수정할 수 있습니다.")
      onReload(result.revision)
    })
  }

  // 링크를 복사하기 전에 아직 열리는 주소인지 확인합니다. 확인하지 못하면 null입니다.
  async function checkShare() {
    const live = await presence.refresh()
    if (!live) return null
    return live.state === "active" && live.status === "published"
  }

  return (
    <FormProvider {...form}>
      <EditorHeader
        conflict={conflict}
        logo={images.logo}
        actionRef={actionRef}
        status={status}
        sharePath={sharePath}
        pending={pending}
        exporting={exporting}
        onExport={exportQuote}
        onSave={() => submit("save")}
        onPublish={() => submit("publish")}
        onUnpublish={unpublishDialog.setTrue}
        onCheckShare={checkShare}
        viewers={presence.viewers}
      />
      <form
        className="@container flex flex-1 flex-col gap-5 rounded-b-2xl bg-background/60 p-4 lg:p-6"
        onSubmit={(event) => event.preventDefault()}
        aria-busy={pending}
        inert={pending}
      >
        {conflict === "quote" && (
          <ConflictBanner
            quoteId={id}
            remote={remote}
            stale={stale}
            dirty={isDirty}
            published={published}
            supplierEditing={!published && supplierEdit.value}
            pending={pending}
            onSaveCopy={saveCopy}
          />
        )}
        {conflict === "supplier" && (
          <div
            id="quote-conflict"
            tabIndex={-1}
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm leading-6 break-keep"
          >
            <span>
              공급자 정보가 변경되었습니다. 최신 정보와 로고·도장을 확인한 뒤
              다시 발행해 주세요.
            </span>
            <button
              id="review-supplier"
              type="button"
              className="rounded-lg border bg-card px-3 py-2 font-semibold text-primary"
              onClick={() => setConflict(null)}
            >
              변경 내용 확인했습니다
            </button>
          </div>
        )}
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
          supplierRevision={supplierRevision}
          onSupplierSaved={(value, version, latestImages) =>
            setSupplier({
              supplier: value,
              supplierRevision: version,
              images: latestImages ?? images,
            })
          }
          seal={images.seal}
          documentNumber={documentNumber}
          disabled={locked}
          supplierDisabled={published}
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
          disabled={locked}
        />
      </form>
      <QuotePreviewDialog
        preview={preview}
        making={exporting}
        onChange={setPreview}
        onDownload={(format, { index, input }) =>
          download(format, index, input)
        }
      />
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
