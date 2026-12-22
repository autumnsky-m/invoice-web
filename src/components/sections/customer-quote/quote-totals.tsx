import { Info } from "lucide-react"

import { formatCurrency, formatPercent } from "@/lib/format"
import { quoteLabels as labels } from "@/lib/quote/labels"
import type { CustomerQuote } from "@/lib/quote/types"

function TotalRow({
  label,
  formula,
  amount,
}: {
  label: string
  formula: string
  amount: number
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm sm:text-[15px]">
      <dt className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 font-medium">
        <span className="sm:w-16">{label}</span>
        <span className="text-xs font-normal text-muted-foreground sm:text-[13px]">
          {formula}
        </span>
      </dt>
      <dd className="ml-auto font-semibold tabular-nums">
        {formatCurrency(amount)}
      </dd>
    </div>
  )
}

export function QuoteTotals({
  quote,
  amounts,
}: {
  quote: Pick<CustomerQuote, "managementRate" | "profitRate" | "notice">
  amounts: CustomerQuote["plans"][number]["amounts"]
}) {
  const showFee = quote.managementRate > 0
  const { formula } = labels
  return (
    <section
      aria-label={labels.total}
      className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-10"
    >
      <dl className="min-w-0 space-y-3 lg:col-start-2 lg:row-start-1">
        <TotalRow
          label={labels.subtotal}
          formula={formula.subtotal}
          amount={amounts.subtotal}
        />
        {showFee && (
          <TotalRow
            label={labels.managementFee}
            formula={formula.managementFee(formatPercent(quote.managementRate))}
            amount={amounts.managementFee}
          />
        )}
        <TotalRow
          label={labels.profit}
          formula={formula.profit(formatPercent(quote.profitRate), showFee)}
          amount={amounts.profit}
        />
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t-2 border-primary pt-4">
          <dt className="space-y-1">
            <span className="flex items-baseline gap-2 text-lg font-bold tracking-tight">
              {labels.total}
              <span className="text-xs font-medium text-muted-foreground">
                {labels.vatExcluded}
              </span>
            </span>
            <span className="block text-xs text-muted-foreground sm:text-[13px]">
              {showFee ? formula.total : formula.totalWithoutFee}
            </span>
          </dt>
          <dd className="ml-auto text-2xl font-bold tracking-tight text-primary tabular-nums sm:text-[28px]">
            {formatCurrency(amounts.total)}
          </dd>
        </div>
      </dl>
      {quote.notice.trim() && (
        <aside className="self-start rounded-xl bg-muted/70 p-4 sm:p-5 lg:col-start-1 lg:row-start-1">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Info aria-hidden className="size-4 text-primary" />
            {labels.notice}
          </h3>
          <p className="mt-2 text-sm leading-6 break-keep whitespace-pre-line text-muted-foreground">
            {quote.notice}
          </p>
        </aside>
      )}
    </section>
  )
}
