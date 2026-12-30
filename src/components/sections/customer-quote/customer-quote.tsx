"use client"

import { Download, History } from "lucide-react"
import { usePathname } from "next/navigation"
import { useState } from "react"

import { Container } from "@/components/common/container"
import { QuoteLogo } from "@/components/common/quote-logo"
import { buttonVariants } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatCurrency, formatDate } from "@/lib/format"
import { quoteLabels as labels } from "@/lib/quote/labels"
import type { CustomerQuote as Quote } from "@/lib/quote/types"
import { cn } from "@/lib/utils"

import { QuoteItems } from "./quote-items"
import { QuoteSummary } from "./quote-summary"
import { QuoteTotals } from "./quote-totals"

function DocumentHeader({
  quote,
  pdfPlan,
}: {
  quote: Quote
  // PDF 링크가 받을 안. 링크가 없는 곳에서는 null입니다.
  pdfPlan: number | null
}) {
  const path = usePathname()
  return (
    <header className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-3 sm:gap-x-4 md:mb-6">
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {quote.images?.logo && (
          <QuoteLogo
            src={quote.images.logo}
            className="h-9 max-w-[74px] sm:h-10 sm:max-w-[118px]"
          />
        )}
        <h1 className="text-[26px] font-bold tracking-tight sm:text-[32px]">
          {labels.heading}
        </h1>
      </div>
      <div className="order-last flex w-full flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground md:order-none md:w-auto md:border-l md:pl-4 md:text-sm">
        <span className="flex flex-wrap items-center gap-x-2 md:hidden">
          {labels.documentNumber}
          <strong className="font-semibold text-foreground">
            {quote.documentNumber}
          </strong>
        </span>
        <span className="flex gap-2">
          {labels.issueDate}
          {quote.issueDate && (
            <time dateTime={quote.issueDate}>
              {formatDate(quote.issueDate)}
            </time>
          )}
        </span>
      </div>
      {quote.isExpired && (
        <div className="order-last flex items-center gap-2 rounded-lg bg-warning px-3 py-1.5 text-sm font-medium text-warning-foreground md:order-none">
          <History aria-hidden className="size-4 shrink-0" />
          <span>
            {labels.status.expired} · {formatDate(quote.expiresOn)}
          </span>
        </div>
      )}
      {pdfPlan !== null && (
        <a
          href={`${path}/pdf?plan=${pdfPlan + 1}`}
          className={cn(
            buttonVariants({ size: "lg" }),
            "ml-auto h-11 gap-2 rounded-[10px] px-4 text-sm font-semibold max-[400px]:gap-1.5 max-[400px]:px-2.5 sm:px-5 sm:text-[15px]"
          )}
        >
          <Download aria-hidden />
          {labels.downloadPdf}
        </a>
      )}
    </header>
  )
}

function PlanBody({
  quote,
  plan,
}: {
  quote: Quote
  plan: Quote["plans"][number]
}) {
  return (
    <>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-lg font-bold tracking-tight">
          {labels.itemsHeading}
        </h2>
        <p className="text-[13px] text-muted-foreground sm:text-sm">
          {labels.introduction}
        </p>
      </div>
      <QuoteItems plan={plan} columnWidths={quote.columnWidths} />
      <QuoteTotals quote={quote} amounts={plan.amounts} />
    </>
  )
}

export function CustomerQuote({
  quote,
  preview,
}: {
  quote: Quote
  // 작성 화면의 미리보기 창은 보는 안을 직접 관리하고 PDF 링크를 두지 않습니다.
  preview?: { index: number; onIndexChange: (index: number) => void }
}) {
  const [ownIndex, setOwnIndex] = useState(0)
  const index = preview?.index ?? ownIndex
  const setIndex = preview?.onIndexChange ?? setOwnIndex
  const multiple = quote.plans.length > 1
  const active = quote.plans[index]
  const overview = (
    <>
      <div className="flex flex-col justify-between gap-3 rounded-xl bg-accent/70 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:px-5 sm:py-4">
        {multiple && (
          <TabsList
            activateOnFocus
            aria-label={labels.plansHeading}
            className="w-full max-w-full flex-wrap gap-1 rounded-[10px] bg-primary/7 p-1 group-data-horizontal/tabs:h-auto sm:w-fit"
          >
            {quote.plans.map((plan, i) => (
              <TabsTrigger
                key={i}
                value={i}
                className="min-h-10 min-w-0 flex-auto rounded-lg px-3 py-2 font-medium wrap-anywhere whitespace-normal text-muted-foreground sm:min-w-24 sm:px-5 sm:text-[15px] data-active:bg-card data-active:font-bold data-active:text-primary"
              >
                {plan.name}
              </TabsTrigger>
            ))}
          </TabsList>
        )}
        <div
          aria-live="polite"
          aria-atomic="true"
          className={cn(
            "flex grow flex-col items-center justify-between gap-x-5 gap-y-1 sm:flex-row sm:flex-wrap",
            multiple && "sm:justify-end"
          )}
        >
          <span className="text-[13px] font-medium text-accent-foreground sm:text-sm">
            {labels.amount}
          </span>
          <strong className="max-w-full text-[26px] leading-tight font-bold tracking-tight wrap-anywhere text-primary tabular-nums sm:text-[30px]">
            {formatCurrency(active.amounts.total)}
          </strong>
        </div>
      </div>
      <QuoteSummary quote={quote} />
    </>
  )

  return (
    <Container className="my-3 min-w-0 px-2.5 sm:my-6 md:px-5 lg:my-8 lg:px-8">
      <article className="min-w-0 rounded-2xl border bg-card px-4 py-5 wrap-anywhere shadow-xs sm:px-6 sm:py-7 lg:px-10 lg:py-9">
        <DocumentHeader quote={quote} pdfPlan={preview ? null : index} />
        {multiple ? (
          <Tabs
            value={index}
            onValueChange={(next) => {
              if (typeof next === "number") setIndex(next)
            }}
            className="min-w-0 gap-0"
          >
            {overview}
            {quote.plans.map((plan, i) => (
              <TabsContent
                key={i}
                value={i}
                className="min-w-0 rounded-lg focus-visible:ring-2 focus-visible:ring-ring"
              >
                <PlanBody quote={quote} plan={plan} />
              </TabsContent>
            ))}
          </Tabs>
        ) : (
          <>
            {overview}
            <PlanBody quote={quote} plan={active} />
          </>
        )}
      </article>
    </Container>
  )
}
