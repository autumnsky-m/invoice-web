import { useWatch } from "react-hook-form"

import { formatNumber, formatPercent } from "@/lib/format"
import { quoteLabels } from "@/lib/quote/labels"
import type { Calculation } from "@/lib/quote/calculate"

import type { QuoteFormValues } from "./quote-editor"

const rateFields = ["managementRate", "profitRate"] as const

function SummaryAmount({
  label,
  amount,
  rate,
}: {
  label: string
  amount: number
  rate?: number | null
}) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3 @2xl:flex-1 @2xl:flex-col @2xl:gap-1.5">
      <dt className="flex flex-wrap items-baseline gap-x-1.5 font-medium text-muted-foreground">
        {label}
        {rate !== undefined && (
          <span className="text-xs wrap-anywhere">
            {rate === null ? "–" : formatPercent(rate)}
          </span>
        )}
      </dt>
      <dd className="text-right font-semibold wrap-anywhere @2xl:text-left @2xl:text-lg">
        {formatNumber(amount)}
        <span className="ml-0.5 text-sm font-medium">원</span>
      </dd>
    </div>
  )
}

export function ItemsSummary({ amounts }: { amounts: Calculation }) {
  const [managementRate, profitRate] = useWatch<
    QuoteFormValues,
    typeof rateFields
  >({
    name: rateFields,
    exact: true,
  })

  if (amounts.error)
    return (
      <p
        id="plan-calculation-error"
        tabIndex={-1}
        role="status"
        className="border-t bg-warning p-5 font-medium text-warning-foreground"
      >
        {amounts.error}
      </p>
    )
  return (
    <div className="@container border-t bg-accent/40">
      <dl className="flex flex-col gap-3 p-5 tabular-nums @2xl:flex-row @2xl:items-center @2xl:gap-5 @2xl:px-6">
        <SummaryAmount
          label={quoteLabels.editor.subtotal}
          amount={amounts.subtotal}
        />
        {managementRate !== 0 && (
          <SummaryAmount
            label={quoteLabels.managementFee}
            amount={amounts.managementFee}
            rate={managementRate}
          />
        )}
        <SummaryAmount
          label={quoteLabels.profit}
          amount={amounts.profit}
          rate={profitRate}
        />
        <div className="min-w-0 space-y-1 border-t border-primary/15 pt-4 @2xl:min-w-52 @2xl:border-t-0 @2xl:border-l @2xl:pt-0 @2xl:pl-6 @2xl:text-right">
          <dt className="flex flex-wrap items-center justify-between gap-x-2 font-semibold @2xl:justify-end">
            {quoteLabels.editor.estimatedTotal}
            <span className="text-xs font-normal text-muted-foreground">
              {quoteLabels.editor.vatExcluded}
            </span>
          </dt>
          <dd className="text-right text-2xl font-bold tracking-tight wrap-anywhere text-primary">
            {formatNumber(amounts.total)}
            <span className="ml-1 text-base font-semibold">원</span>
          </dd>
        </div>
      </dl>
    </div>
  )
}
