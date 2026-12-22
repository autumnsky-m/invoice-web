import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_basic,
  tableFeatures,
} from "@tanstack/react-table"
import { ArrowDown, CircleHelp, FileCheck2, FileText } from "lucide-react"
import Link from "next/link"

import { StatusBadge } from "@/components/common/status-badge"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { formatCurrency, formatDate } from "@/lib/format"
import { quoteLabels } from "@/lib/quote/labels"
import { quoteDisplayName } from "@/lib/quote/projects"
import type { QuoteListRow } from "@/lib/quote/types"
import { cn } from "@/lib/utils"

export const quoteTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { basic: sortFn_basic },
})

const column = createColumnHelper<typeof quoteTableFeatures, QuoteListRow>()

function QuoteTitle({ quote }: { quote: QuoteListRow }) {
  const { changes } = useQuotePreviews()
  const copied = changes.get(quote.id)?.copiedTitle === quote.title
  const published = quote.status === "published"
  const Icon = published ? FileCheck2 : FileText
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-[10px] @max-4xl:hidden",
          published
            ? "bg-success text-success-foreground"
            : "bg-accent/75 text-primary"
        )}
      >
        <Icon className="size-[18px] stroke-[1.7]" />
      </span>
      <div className="grid min-w-0 gap-0.5">
        <Link
          href={`/quotes/${quote.id}`}
          className={cn(
            "w-fit rounded-sm text-[15px] leading-6 font-semibold tracking-tight wrap-anywhere break-keep whitespace-normal outline-none hover:text-primary hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring",
            !quote.alias &&
              !quote.title.trim() &&
              "font-medium text-muted-foreground"
          )}
        >
          {quoteDisplayName(quote)}
        </Link>
        {quote.alias && quote.title.trim() && (
          <span className="text-xs leading-5 wrap-anywhere whitespace-normal text-muted-foreground">
            {quote.title}
          </span>
        )}
        {copied && !quote.documentNumber && (
          <span className="text-xs text-muted-foreground">복제본</span>
        )}
        {quote.documentNumber && (
          <span className="text-xs leading-5 wrap-anywhere whitespace-normal text-muted-foreground tabular-nums">
            <span className="sr-only">문서번호 </span>
            {quote.documentNumber}
          </span>
        )}
      </div>
    </div>
  )
}

export const quoteColumns = column.columns([
  column.accessor("title", {
    header: "견적명",
    cell: ({ row }) => <QuoteTitle quote={row.original} />,
  }),
  column.accessor("clientName", {
    header: quoteLabels.clientName,
    cell: ({ getValue }) =>
      getValue().trim() || (
        <span className="text-muted-foreground">미입력</span>
      ),
  }),
  column.accessor("status", {
    header: "상태",
    cell: ({ getValue }) => <StatusBadge status={getValue()} />,
  }),
  column.accessor("total", {
    header: () => (
      <Tooltip>
        <TooltipTrigger
          type="button"
          aria-label="총계 (첫 번째 안 기준)"
          className="inline-flex cursor-help items-center gap-1 rounded-sm focus-visible:outline-ring @max-2xl:hidden"
        >
          {quoteLabels.total}
          <CircleHelp className="size-3.5" aria-hidden />
        </TooltipTrigger>
        <TooltipContent>
          첫 번째 안의 총계입니다. 부가세는 별도입니다.
        </TooltipContent>
      </Tooltip>
    ),
    cell: ({ getValue }) => (
      <>
        <span className="sr-only @2xl:hidden">첫 번째 안 총계 </span>
        {formatCurrency(getValue())}
      </>
    ),
  }),
  column.accessor("issueDate", {
    header: () => (
      <span className="inline-flex items-center gap-1">
        {quoteLabels.editor.issueDate}
        <ArrowDown className="size-3.5" aria-hidden />
      </span>
    ),
    sortFn: "basic",
    cell: ({ getValue }) => (
      <time dateTime={getValue()}>
        {formatDate(getValue(), "yyyy. MM. dd.")}
      </time>
    ),
  }),
  column.display({
    id: "actions",
    header: () => <span className="sr-only">견적 작업</span>,
  }),
])

// 좁은 화면에서도 같은 표의 모든 값을 읽을 수 있게 행을 세 줄로 배치합니다.
export const columnStyles: Record<string, string> = {
  title: "@2xl:pl-4 @4xl:pl-6 @max-2xl:col-span-2",
  clientName:
    "w-[18%] @4xl:w-[19%] whitespace-normal break-keep wrap-anywhere @max-2xl:w-auto @max-2xl:col-start-1 @max-2xl:row-start-2 @max-2xl:text-muted-foreground @max-2xl:text-[13px]",
  status:
    "w-20 @4xl:w-24 text-center @max-2xl:col-start-1 @max-2xl:row-start-3 @max-2xl:w-auto @max-2xl:text-left",
  total:
    "w-[17%] text-right tabular-nums @max-2xl:col-start-2 @max-2xl:col-span-2 @max-2xl:row-start-3 @max-2xl:w-auto whitespace-normal wrap-anywhere",
  issueDate:
    "w-28 @4xl:w-36 text-center tabular-nums @max-2xl:w-auto @max-2xl:col-start-2 @max-2xl:col-span-2 @max-2xl:row-start-2 @max-2xl:text-right @max-2xl:text-[13px]",
  actions:
    "w-12 @4xl:w-16 text-center @max-2xl:col-start-3 @max-2xl:row-start-1 @max-2xl:w-auto @max-2xl:-mr-2 @max-2xl:-mt-1",
}
