import { formatCurrency, formatNumber } from "@/lib/format"
import { groupItems } from "@/lib/quote/group-items"
import { quoteLabels } from "@/lib/quote/labels"
import type { CustomerQuote } from "@/lib/quote/types"

type Plan = CustomerQuote["plans"][number]
type Item = Plan["items"][number]

const labels = quoteLabels.item

function ItemAmount({ row }: { row: Item }) {
  return (
    <>
      {row.amount !== null && formatCurrency(row.amount)}
      {row.excluded && (
        <span className="block text-xs font-medium text-muted-foreground">
          {quoteLabels.excluded}
        </span>
      )}
    </>
  )
}

function ItemDetails({ row }: { row: Item }) {
  return (
    <div className="space-y-2 py-3 first:pt-1.5 last:pb-0">
      {row.description && (
        <p className="whitespace-pre-wrap">
          <span className="sr-only">{labels.description} </span>
          {row.description}
        </p>
      )}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[13px] [&_dt]:shrink-0 [&_dt]:text-xs [&_dt]:text-muted-foreground">
        {row.quantity !== null && (
          <div className="flex items-baseline justify-between gap-2">
            <dt>{labels.quantity}</dt>
            <dd>{formatNumber(row.quantity)}</dd>
          </div>
        )}
        {row.days !== null && (
          <div className="flex items-baseline justify-between gap-2">
            <dt>{labels.days}</dt>
            <dd>{formatNumber(row.days)}</dd>
          </div>
        )}
        <div className="col-start-1 border-t pt-2 text-right">
          <dt>{labels.unitPrice}</dt>
          <dd className="mt-0.5 text-sm">
            {row.unitPrice !== null && formatCurrency(row.unitPrice)}
          </dd>
        </div>
        <div className="border-t pt-2 text-right">
          <dt>{labels.amount}</dt>
          <dd className="mt-0.5 text-sm font-semibold">
            <ItemAmount row={row} />
          </dd>
        </div>
      </dl>
      {row.note && (
        <p className="text-[13px] whitespace-pre-wrap text-muted-foreground">
          <span className="mr-1.5 font-medium">{labels.note}</span>
          {row.note}
        </p>
      )}
    </div>
  )
}

export function QuoteItems({ plan }: { plan: Plan }) {
  const groups = groupItems(plan.items)
  const subtotals = new Map(
    plan.amounts.categorySubtotals.map(({ category, amount }) => [
      category,
      formatCurrency(amount),
    ])
  )

  if (!groups.length) {
    return (
      <p className="border-y py-8 text-center text-sm text-muted-foreground">
        {quoteLabels.emptyItems}
      </p>
    )
  }

  return (
    <div className="min-w-0 text-sm wrap-anywhere break-keep tabular-nums">
      {/* 구분별로 행 그룹을 나누고 직접 연결한 내역의 항목명만 병합합니다. */}
      <table
        aria-label={quoteLabels.itemsHeading}
        className="hidden w-full table-fixed border-y border-t-2 border-t-primary text-left text-[13px] leading-5 md:table lg:text-sm [&_td]:px-1.5 [&_td]:py-2.5 lg:[&_td]:px-3 [&_th]:px-1.5 [&_th]:py-2.5 lg:[&_th]:px-3"
      >
        <thead className="border-b bg-muted/75 text-muted-foreground [&_th]:font-semibold">
          <tr>
            <th scope="col" className="w-[15%] text-left">
              {labels.name}
            </th>
            <th scope="col" className="text-left">
              {labels.description}
            </th>
            <th scope="col" className="w-[7%] text-right">
              {labels.quantity}
            </th>
            <th scope="col" className="w-[7%] text-right">
              {labels.days}
            </th>
            <th scope="col" className="w-[16%] text-right">
              {labels.unitPrice}
            </th>
            <th scope="col" className="w-[17%] text-right">
              {labels.amount}
            </th>
            <th scope="col" className="w-[15%] text-left">
              {labels.note}
            </th>
          </tr>
        </thead>
        {groups.map(({ number, category, items }) => (
          <tbody key={category} className="divide-y border-b">
            <tr className="bg-accent/65 text-accent-foreground">
              <th
                colSpan={7}
                scope="rowgroup"
                className="text-left text-sm font-semibold"
              >
                <span className="sr-only">{labels.category} </span>
                {number}. {category}
              </th>
            </tr>
            {items.map(({ name, rows }) =>
              rows.map((row, index) => (
                <tr key={index}>
                  {index === 0 && (
                    <th
                      scope="row"
                      rowSpan={rows.length}
                      className="border-r text-left font-medium whitespace-pre-wrap"
                    >
                      {name}
                    </th>
                  )}
                  <td className="whitespace-pre-wrap">{row.description}</td>
                  <td className="text-right">
                    {row.quantity !== null && formatNumber(row.quantity)}
                  </td>
                  <td className="text-right">
                    {row.days !== null && formatNumber(row.days)}
                  </td>
                  <td className="text-right">
                    {row.unitPrice !== null && formatCurrency(row.unitPrice)}
                  </td>
                  <td className="text-right font-semibold">
                    <ItemAmount row={row} />
                  </td>
                  <td className="whitespace-pre-wrap text-muted-foreground">
                    {row.note}
                  </td>
                </tr>
              ))
            )}
            <tr className="bg-muted/45 text-right font-semibold">
              <th scope="row" colSpan={5} className="text-right font-medium">
                {quoteLabels.categorySubtotal}
              </th>
              <td>{subtotals.get(category)}</td>
              <td />
            </tr>
          </tbody>
        ))}
      </table>

      <section
        aria-label={quoteLabels.itemsHeading}
        className="space-y-4 md:hidden"
      >
        {groups.map(({ number, category, items }) => (
          <div key={category} className="overflow-clip rounded-xl border">
            <h3 className="border-b bg-accent/65 px-4 py-3 font-semibold text-accent-foreground">
              <span className="sr-only">{labels.category} </span>
              {number}. {category}
            </h3>
            <div className="divide-y">
              {items.map(({ name, rows }, index) => (
                <div key={index} className="px-4 py-3.5">
                  <h4 className="font-semibold whitespace-pre-wrap">
                    <span className="sr-only">{labels.name} </span>
                    {name}
                  </h4>
                  <div className="divide-y divide-dashed">
                    {rows.map((row, rowIndex) => (
                      <ItemDetails key={rowIndex} row={row} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-between gap-3 border-t bg-muted/45 px-4 py-3 font-semibold">
              <span className="shrink-0">{quoteLabels.categorySubtotal}</span>
              <span className="text-right">{subtotals.get(category)}</span>
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
