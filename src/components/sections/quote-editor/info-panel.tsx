import {
  Building2,
  CalendarDays,
  ChevronDown,
  Pencil,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react"
import { useRef } from "react"
import { useWatch } from "react-hook-form"
import type { useBoolean } from "usehooks-ts"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useQuoteAlias } from "@/hooks/use-quote-alias"
import { formatDate, formatNumber, formatPercent } from "@/lib/format"
import { overviewTextError } from "@/lib/quote/check"
import { quoteLabels } from "@/lib/quote/labels"
import { cn } from "@/lib/utils"
import type { SupplierImages } from "@/lib/supplier-images"
import type { Supplier } from "@/lib/validations/quote"

import { AddToSchedule } from "./add-to-schedule"
import { SupplierIdentity } from "./document-number"
import { OverviewFields, OverviewFooter, overviewLabels } from "./overview-card"
import { QuoteAliasInput } from "./quote-alias-input"
import type { QuoteFormValues } from "./quote-editor"
import { SupplierCard } from "./supplier-card"

const overviewFields = [
  "title",
  "clientName",
  "eventPeriod",
  "venue",
  "issueDate",
  "validDays",
  "paymentTerms",
  "notice",
] as const

function useEditorClose(onClose: () => void) {
  const editRef = useRef<HTMLButtonElement>(null)

  function close() {
    onClose()
    // 닫힌 영역의 수정 버튼이 다시 나타난 뒤에만 초점을 돌립니다.
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) editRef.current?.focus()
    })
  }

  return { editRef, close }
}

function SummaryHeader({
  action,
  title,
  icon: Icon,
  onEdit,
  editRef,
}: {
  action?: React.ReactNode
  title: string
  icon: LucideIcon
  onEdit?: () => void
  editRef: React.Ref<HTMLButtonElement>
}) {
  return (
    <div className="mb-1 flex flex-wrap items-center gap-2">
      <h2 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
        <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-primary">
          <Icon className="size-4.5" aria-hidden />
        </span>
        {title}
      </h2>

      <div className="ml-auto flex items-center gap-1">
        {action}
        {onEdit && (
          <Button
            ref={editRef}
            type="button"
            variant="outline"
            className="w-[4.25rem] shrink-0 text-accent-foreground hover:bg-accent hover:text-accent-foreground"
            aria-label={`${title} 수정`}
            onClick={onEdit}
          >
            <Pencil className="size-3.5" aria-hidden />
            수정
          </Button>
        )}
      </div>
    </div>
  )
}

function SummaryRow({
  paired,
  children,
}: {
  paired?: boolean
  children: React.ReactNode
}) {
  return (
    <dl
      className={cn(
        "grid items-start gap-x-4 gap-y-2",
        paired && "@min-[25rem]:grid-cols-[minmax(0,1fr)_minmax(12rem,1fr)]"
      )}
    >
      {children}
    </dl>
  )
}

function InfoField({
  label,
  value,
  emphasis,
  placeholder,
}: {
  label: string
  value: string
  emphasis?: boolean
  placeholder?: string
}) {
  const empty = !value.trim()
  if (empty && !placeholder) return null

  return (
    <div className="grid grid-cols-[var(--label-width)_minmax(0,1fr)] items-baseline gap-x-2 leading-[22px]">
      <dt className="text-[13px] font-medium text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "font-medium wrap-anywhere break-keep whitespace-pre-line tabular-nums",
          emphasis &&
            !empty &&
            "text-base leading-[22px] font-semibold tracking-tight",
          empty && "font-normal text-muted-foreground"
        )}
      >
        {empty ? placeholder : value}
      </dd>
    </div>
  )
}

function Details({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <details className="group mt-1">
      <summary className="flex min-h-6 w-fit cursor-pointer list-none items-center gap-1 rounded-sm text-[13px] font-medium text-accent-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        <span className="sr-only">{label} </span>상세보기
        <ChevronDown className="size-3.5 group-open:rotate-180" aria-hidden />
      </summary>
      <dl className="mt-2 grid gap-2 border-t pt-3">{children}</dl>
    </details>
  )
}

function OverviewSummary({ summaryOnly }: { summaryOnly: boolean }) {
  const [
    title,
    clientName,
    eventPeriod,
    venue,
    issueDate,
    validDays,
    paymentTerms,
    notice,
  ] = useWatch<QuoteFormValues, typeof overviewFields>({
    name: overviewFields,
    exact: true,
  })
  const { editor } = quoteLabels
  const periodRow = (
    <SummaryRow>
      <InfoField
        label={editor.eventPeriod}
        value={eventPeriod}
        placeholder="—"
      />
    </SummaryRow>
  )

  return (
    <>
      <SummaryRow>
        <InfoField
          label={overviewLabels.title}
          value={title}
          emphasis
          placeholder="미입력"
        />
      </SummaryRow>
      {summaryOnly && periodRow}
      <SummaryRow paired>
        <InfoField
          label={quoteLabels.clientName}
          value={clientName}
          placeholder="—"
        />
        <InfoField label={quoteLabels.venue} value={venue} placeholder="—" />
      </SummaryRow>
      {!summaryOnly && periodRow}
      <SummaryRow paired>
        <InfoField
          label={editor.issueDate}
          value={
            issueDate &&
            (overviewTextError("issueDate", issueDate)
              ? "확인 필요"
              : formatDate(issueDate, "yyyy. MM. dd."))
          }
          placeholder="—"
        />
        <InfoField
          label={editor.validDays}
          value={validDays === null ? "" : `${formatNumber(validDays)}일`}
          placeholder="—"
        />
      </SummaryRow>
      {(paymentTerms.trim() || notice.trim()) && (
        <Details label="행사 개요">
          <InfoField label={quoteLabels.paymentTerms} value={paymentTerms} />
          <InfoField label={editor.notice} value={notice} />
        </Details>
      )}
    </>
  )
}

const calculationFields = [
  "managementRate",
  "profitRate",
  "roundingUnit",
] as const

function CalculationSummary() {
  const [managementRate, profitRate, roundingUnit] = useWatch<
    QuoteFormValues,
    typeof calculationFields
  >({
    name: calculationFields,
    exact: true,
  })
  const { editor } = quoteLabels
  const conditions = [
    [
      editor.managementRate,
      managementRate === null ? "—" : formatPercent(managementRate),
    ],
    [editor.profitRate, profitRate === null ? "—" : formatPercent(profitRate)],
    [
      editor.roundingUnit,
      roundingUnit === null ? "—" : `${formatNumber(roundingUnit)}원`,
    ],
  ]

  return (
    <div className="flex flex-col gap-3 border-t bg-accent/30 px-5 py-3 @2xl:flex-row @2xl:items-center @2xl:gap-6">
      <h3 className="flex items-center gap-2 font-semibold text-accent-foreground">
        <SlidersHorizontal aria-hidden className="size-4" />
        계산 조건
      </h3>
      <dl className="grid grid-cols-3 divide-x @2xl:flex @2xl:border-l">
        {conditions.map(([label, value]) => (
          <div
            key={label}
            className="flex flex-col items-center gap-1 @2xl:flex-row @2xl:gap-3 @2xl:px-6"
          >
            <dt className="text-[13px] font-medium text-muted-foreground">
              {label}
            </dt>
            <dd className="max-w-full font-medium wrap-anywhere tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function SupplierSummary({
  supplier,
  summaryOnly,
}: {
  supplier: Supplier
  summaryOnly: boolean
}) {
  const labels = quoteLabels.supplier
  if (!Object.values(supplier).some((value) => value.trim())) {
    return (
      <p className="text-muted-foreground">등록된 공급자 정보가 없습니다.</p>
    )
  }

  const addressRow = supplier.address.trim() && (
    <SummaryRow>
      <InfoField label={labels.address} value={supplier.address} />
    </SummaryRow>
  )

  return (
    <>
      {summaryOnly && addressRow}
      {(supplier.representative.trim() || supplier.businessNumber.trim()) && (
        <SummaryRow paired>
          <InfoField
            label={labels.representative}
            value={supplier.representative}
          />
          <InfoField
            label={labels.businessNumber}
            value={supplier.businessNumber}
          />
        </SummaryRow>
      )}
      {!summaryOnly && addressRow}
      {(supplier.businessType.trim() || supplier.businessItem.trim()) && (
        <SummaryRow paired>
          <InfoField
            label={labels.businessType}
            value={supplier.businessType}
          />
          <InfoField
            label={labels.businessItem}
            value={supplier.businessItem}
          />
        </SummaryRow>
      )}
      {(supplier.phone.trim() || supplier.fax.trim()) && (
        <Details label="공급자 정보">
          <InfoField label={labels.phone} value={supplier.phone} />
          <InfoField label={labels.fax} value={supplier.fax} />
        </Details>
      )}
    </>
  )
}

export function InfoPanel({
  overviewKey,
  quoteId,
  alias,
  supplier,
  supplierRevision,
  onSupplierSaved,
  seal,
  documentNumber,
  disabled,
  supplierDisabled,
  overviewEdit,
  supplierEdit,
  readSupplier,
}: {
  overviewKey: number
  quoteId: string
  alias: string
  supplier: Supplier
  supplierRevision: number | null
  onSupplierSaved: (
    supplier: Supplier,
    version: number,
    images?: SupplierImages
  ) => void
  seal: string | null
  documentNumber: string | null
  disabled: boolean
  // 공급자 정보는 견적과 별도로 저장되므로 잠금을 따로 정합니다.
  supplierDisabled: boolean
  overviewEdit: ReturnType<typeof useBoolean>
  supplierEdit: ReturnType<typeof useBoolean>
  readSupplier: React.Ref<() => Supplier>
}) {
  const editingOverview = !disabled && overviewEdit.value
  const editingSupplier = !supplierDisabled && supplierEdit.value
  // 입력 중에는 기존 입력 행에 맞춰 반대쪽 요약의 순서도 유지합니다.
  const summaryOnly = !editingOverview && !editingSupplier
  const overview = useEditorClose(overviewEdit.setFalse)
  const provider = useEditorClose(supplierEdit.setFalse)
  // 공급자 입력 폼은 항목 수가 달라 독립적으로 배치합니다.
  // 나란히 표시할 때는 각 영역의 크기 컨테이너를 해제해야 부모 행을 공유할 수 있습니다.
  const sharedRows = !editingSupplier
  const section = cn(
    "min-w-0 px-5 py-4",
    sharedRows
      ? "@max-[56rem]:@container @min-[56rem]:row-span-7 @min-[56rem]:grid-rows-subgrid"
      : "@container"
  )
  const summary =
    "grid grid-cols-1 content-start gap-y-2 [--label-width:5.625rem] @min-[62rem]:[--label-width:6.25rem]"
  const editing =
    "grid grid-cols-1 content-start gap-y-3 px-4 [--label-width:5.125rem] @min-[56rem]:py-[18px] @min-[66rem]:px-[22px] @min-[66rem]:[--label-width:5.75rem]"
  const aliasField = useQuoteAlias(quoteId, alias)
  const aliasInput = <QuoteAliasInput alias={aliasField} />

  return (
    <Card className="@container gap-0 rounded-2xl py-0 shadow-xs">
      <div
        className={cn(
          "grid grid-cols-1 @min-[56rem]:grid-cols-2",
          sharedRows && "@min-[56rem]:grid-rows-[repeat(7,auto)]",
          editingOverview &&
            !editingSupplier &&
            "@min-[56rem]:grid-cols-[minmax(0,57fr)_minmax(0,43fr)]",
          editingSupplier &&
            !editingOverview &&
            "@min-[56rem]:grid-cols-[minmax(20rem,1fr)_minmax(0,1.35fr)]"
        )}
      >
        <section className={cn(section, editingOverview ? editing : summary)}>
          {editingOverview ? (
            <OverviewFields aliasInput={aliasInput} />
          ) : (
            <>
              <SummaryHeader
                title="행사 개요"
                action={<AddToSchedule />}
                icon={CalendarDays}
                editRef={overview.editRef}
                onEdit={disabled ? undefined : overviewEdit.setTrue}
              />
              <div className="mb-1">{aliasInput}</div>
              <OverviewSummary summaryOnly={summaryOnly} />
            </>
          )}
        </section>
        {editingOverview && (
          <OverviewFooter key={overviewKey} onClose={overview.close} />
        )}
        <section
          className={cn(
            section,
            "border-t @min-[56rem]:border-t-0 @min-[56rem]:border-l",
            !editingSupplier && summary,
            editingOverview &&
              !editingSupplier && [
                "@min-[56rem]:gap-y-3 @min-[56rem]:px-4 @min-[56rem]:py-[18px] @min-[56rem]:[--label-width:5.6875rem] @min-[66rem]:px-[22px]",
                "@min-[56rem]:[&>dl]:mb-0 @min-[56rem]:[&>dl]:self-center @min-[56rem]:@max-[66rem]:[&>dl]:gap-x-2",
                "@min-[56rem]:[&>details]:mt-0 @min-[56rem]:[&>details]:border-t @min-[56rem]:[&>details]:pt-2",
              ]
          )}
        >
          {editingSupplier && supplierRevision !== null ? (
            <SupplierCard
              readSupplier={readSupplier}
              supplier={supplier}
              supplierRevision={supplierRevision}
              onSupplierSaved={onSupplierSaved}
              seal={seal}
              documentNumber={documentNumber}
              onClose={provider.close}
            />
          ) : (
            <>
              <SummaryHeader
                title="공급자 정보"
                icon={Building2}
                editRef={provider.editRef}
                onEdit={supplierDisabled ? undefined : supplierEdit.setTrue}
              />
              <SupplierIdentity
                documentNumber={documentNumber}
                seal={seal}
                summary
              >
                {supplier.companyName.trim() && (
                  <SummaryRow>
                    <InfoField
                      label={quoteLabels.supplier.companyName}
                      value={supplier.companyName}
                      emphasis
                    />
                  </SummaryRow>
                )}
              </SupplierIdentity>
              <SupplierSummary supplier={supplier} summaryOnly={summaryOnly} />
            </>
          )}
        </section>
      </div>
      {!editingOverview && <CalculationSummary />}
    </Card>
  )
}
