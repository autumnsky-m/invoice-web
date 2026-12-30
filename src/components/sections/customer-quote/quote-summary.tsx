import Image from "next/image"
import { Building2, CalendarDays } from "lucide-react"

import { formatDate } from "@/lib/format"
import { quoteLabels as labels } from "@/lib/quote/labels"
import type { CustomerQuote } from "@/lib/quote/types"
import { cn } from "@/lib/utils"

function Detail({
  label,
  value,
  className,
}: {
  label: string
  value: string
  className?: string
}) {
  if (!value.trim() && label !== labels.documentNumber) return null
  return (
    <div className={cn("flex items-baseline gap-x-3", className)}>
      <dt className="shrink-0 text-[13px] text-muted-foreground sm:text-sm">
        {label}
      </dt>
      <dd className="min-w-0 font-medium wrap-anywhere break-keep whitespace-pre-line">
        {value}
      </dd>
    </div>
  )
}

function SupplierInfo({
  supplier,
  seal,
}: {
  supplier: CustomerQuote["supplier"]
  seal?: string | null
}) {
  const fields = labels.supplier
  return (
    <div className="@container relative grid gap-2 text-sm leading-[1.55] sm:text-[15px] [&_dl]:empty:hidden [&_dt]:w-24">
      <dl className="grid min-h-14 content-center gap-2 pr-16">
        <Detail
          label={fields.companyName}
          value={supplier.companyName}
          className="[&_dd]:font-semibold"
        />
        <Detail label={fields.representative} value={supplier.representative} />
      </dl>
      <dl className="grid gap-2">
        <Detail label={fields.businessNumber} value={supplier.businessNumber} />
        <Detail label={fields.address} value={supplier.address} />
      </dl>
      <dl className="flex flex-col gap-2 @min-[25rem]:flex-row @min-[25rem]:gap-6 @min-[25rem]:[&>div+div_dt]:w-auto">
        <Detail label={fields.businessType} value={supplier.businessType} />
        <Detail label={fields.businessItem} value={supplier.businessItem} />
      </dl>
      <dl className="flex flex-col gap-2 @min-[25rem]:flex-row @min-[25rem]:gap-6 @min-[25rem]:[&>div+div_dt]:w-auto">
        <Detail label={fields.phone} value={supplier.phone} />
        <Detail label={fields.fax} value={supplier.fax} />
      </dl>
      {seal ? (
        <Image
          src={seal}
          unoptimized
          width={56}
          height={56}
          className="absolute top-0 right-0 size-14 object-contain"
          alt="회사 도장"
        />
      ) : (
        <span
          aria-hidden
          className="absolute top-0 right-0 grid size-14 place-items-center rounded-full border border-dashed border-input/60 text-sm text-muted-foreground"
        >
          {labels.seal}
        </span>
      )}
    </div>
  )
}

export function QuoteSummary({ quote }: { quote: CustomerQuote }) {
  return (
    <div className="my-6 grid min-w-0 gap-5 border-b pb-6 md:my-7 md:grid-cols-2 md:gap-0 md:pb-7">
      <section className="min-w-0 md:pr-6 lg:pr-9">
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold tracking-tight">
          <CalendarDays className="size-4.5 text-primary" aria-hidden />
          {labels.eventHeading}
        </h2>
        <dl className="grid gap-2 text-sm leading-[1.55] sm:text-[15px] [&_dt]:w-16">
          <Detail
            label={labels.title}
            value={quote.title}
            className="[&_dd]:font-semibold"
          />
          <Detail label={labels.clientName} value={quote.clientName} />
          <Detail label={labels.eventPeriod} value={quote.eventPeriod} />
          <Detail label={labels.venue} value={quote.venue} />
          <Detail label={labels.paymentTerms} value={quote.paymentTerms} />
          <Detail
            label={labels.validity}
            className="[&_dd]:text-balance"
            value={labels.validityText(
              quote.validDays,
              quote.expiresOn && formatDate(quote.expiresOn)
            )}
          />
        </dl>
      </section>
      <section className="min-w-0 border-t pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-6 lg:pl-9">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2 className="flex items-center gap-2 text-base font-bold tracking-tight">
            <Building2 className="size-4.5 text-primary" aria-hidden />
            {labels.supplierHeading}
          </h2>
          <dl className="hidden text-sm md:block">
            <Detail
              label={labels.documentNumber}
              value={quote.documentNumber}
              className="gap-x-2 [&_dd]:font-semibold [&_dt]:text-[13px]"
            />
          </dl>
        </div>
        <SupplierInfo supplier={quote.supplier} seal={quote.images?.seal} />
      </section>
    </div>
  )
}
