import {
  ArrowDown,
  FileText,
  NotebookText,
  FolderOpen,
  SearchX,
} from "lucide-react"
import Link from "next/link"
import { useState, type RefObject } from "react"

import { EmptyState } from "@/components/common/empty-state"
import { LinkPending } from "@/components/common/link-pending"
import { ListSearch } from "@/components/common/list-search"
import { Selectable } from "@/components/common/selection-bar"
import { StatusBadge } from "@/components/common/status-badge"
import { NewProjectMenu } from "@/components/layout/new-project-menu"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { useSelection, type SelectionControl } from "@/hooks/use-selection"
import { guardNavigation } from "@/hooks/use-unsaved-guard"
import { formatCurrency, formatDate, formatNumber } from "@/lib/format"
import { minutesLabels } from "@/lib/minutes/labels"
import { meetingDay, meetingTime } from "@/lib/minutes/list"
import {
  projectDocuments,
  type ProjectDocument,
} from "@/lib/quote/project-documents"
import { quoteDisplayName } from "@/lib/quote/projects"
import { canMove, selectionKey } from "@/lib/quote/selection"
import type { ProjectFolder } from "@/lib/quote/types"
import { cn } from "@/lib/utils"
import { MinutesRowMenu } from "../minutes-list/minutes-row-menu"
import { MinutesStatus } from "../minutes-list/minutes-table"
import { BulkMoveBar } from "../trash/bulk-move"
import { moveProjectItem } from "../trash/trash-operations"
import { QuoteRowMenu } from "./quote-row-menu"

const tabs = [
  ["all", "전체"],
  ["quotes", "견적서"],
  ["minutes", "회의록"],
] as const

export function ProjectDocuments({
  folder,
  searchRef,
  search,
  onSearch,
  clearSearch,
}: {
  folder: ProjectFolder
  searchRef: RefObject<HTMLInputElement | null>
  search: string
  onSearch: (value: string) => void
  clearSearch: () => void
}) {
  const query = search.trim()
  const groups = projectDocuments(folder, query)
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("all")
  const shown: ProjectDocument[] = groups[tab]
  const selection = useSelection<ProjectDocument["row"]>(
    shown.map((doc) => doc.row),
    selectionKey,
    canMove
  )
  return (
    <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-4 lg:gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList
          aria-label="문서 종류"
          className="w-full rounded-[14px] bg-accent/75 p-1 group-data-horizontal/tabs:h-11 @2xl:w-auto"
        >
          {tabs.map(([key, label]) => (
            <TabsTrigger
              key={key}
              value={key}
              className="group/tab h-full rounded-[10px] font-semibold @2xl:flex-none @2xl:px-4 data-active:bg-card data-active:text-primary"
            >
              {label}
              <span className="min-w-5 rounded-md bg-muted-foreground/10 px-1 text-xs leading-5 tabular-nums group-data-active/tab:bg-primary group-data-active/tab:text-primary-foreground">
                {formatNumber(groups[key].length)}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
        <ListSearch
          label="폴더 내 검색"
          placeholder="문서명·광고주·작성자 검색"
          value={search}
          onChange={onSearch}
          onClear={clearSearch}
          searchRef={searchRef}
        />
        <span className="sr-only" role="status">
          전체 {groups.all.length}건, 견적서 {groups.quotes.length}건, 회의록{" "}
          {groups.minutes.length}건
        </span>
      </div>
      <BulkMoveBar selection={selection} focusRef={searchRef} />
      {tabs.map(([key]) => (
        <TabsContent key={key} value={key} className="min-w-0">
          {groups[key].length ? (
            <DocumentTable rows={groups[key]} selection={selection} />
          ) : (
            <EmptyState
              icon={query ? SearchX : FolderOpen}
              className="min-h-72 rounded-2xl border-solid bg-card px-5 break-keep shadow-xs"
              title={
                query
                  ? "검색 결과가 없습니다"
                  : key === "all"
                    ? "아직 문서가 없습니다"
                    : key === "quotes"
                      ? "아직 견적서가 없습니다"
                      : "아직 회의록이 없습니다"
              }
              description={
                query
                  ? "문서명, 광고주 또는 작성자를 확인해 주세요."
                  : "새 프로젝트에서 견적서나 회의록을 작성해 보세요."
              }
              action={
                query ? (
                  <Button variant="outline" onClick={clearSearch}>
                    검색 초기화
                  </Button>
                ) : (
                  <NewProjectMenu />
                )
              }
            />
          )}
        </TabsContent>
      ))}
    </Tabs>
  )
}

function DocumentTable({
  rows,
  selection,
}: {
  rows: ProjectDocument[]
  selection: SelectionControl<ProjectDocument["row"]>
}) {
  return (
    <div className="overflow-clip rounded-2xl border bg-card shadow-xs">
      <Table aria-label="폴더 내 문서" className="table-fixed @max-2xl:block">
        <TableHeader className="bg-muted/80 @max-2xl:sr-only [&_th]:h-11 [&_th]:text-center [&_th]:text-[13px] [&_th]:text-muted-foreground">
          <TableRow>
            <TableHead className="pl-5 text-left! @4xl:pl-6">문서명</TableHead>
            <TableHead className="w-[24%]">견적 총계 / 회의 일시</TableHead>
            <TableHead className="w-[12%]">상태</TableHead>
            <TableHead className="w-[16%]" aria-sort="descending">
              작성일 <ArrowDown className="inline size-3.5" aria-hidden />
            </TableHead>
            <TableHead className="w-14 @4xl:w-16">
              <span className="sr-only">작업</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="@max-2xl:block">
          {rows.map((doc) => (
            <DocumentRow
              key={doc.kind + doc.row.id}
              doc={doc}
              selection={selection}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function DocumentRow({
  doc,
  selection,
}: {
  doc: ProjectDocument
  selection: SelectionControl<ProjectDocument["row"]>
}) {
  const { openDraft } = useQuotePreviews()
  const quote = doc.kind === "quote"
  const Icon = quote ? FileText : NotebookText
  const title = quote
    ? quoteDisplayName(doc.row)
    : doc.row.title || minutesLabels.untitled
  const detail = quote
    ? doc.row.clientName
    : doc.row.author && "작성자 " + doc.row.author
  return (
    <TableRow
      data-state={
        selection.active && selection.isSelected(doc.row)
          ? "selected"
          : undefined
      }
      className="focus-within:bg-accent/25 hover:bg-accent/25 @max-2xl:grid @max-2xl:grid-cols-[minmax(0,1fr)_auto] @max-2xl:items-center @max-2xl:gap-x-2 @max-2xl:gap-y-1 @max-2xl:p-4 @max-2xl:[&_td]:p-0 @2xl:[&_td]:h-[86px]"
    >
      <TableCell className="pl-5 whitespace-normal @max-2xl:col-start-1 @max-2xl:col-end-3 @max-2xl:row-start-1 @max-2xl:mr-9 @max-2xl:mb-2 @4xl:pl-6">
        <Selectable selection={selection} item={doc.row} name={title}>
          <Link
            onNavigate={guardNavigation}
            href={`/${quote ? "quotes" : "minutes"}/${doc.row.id}`}
            className="flex w-fit max-w-full items-center gap-3 rounded-md wrap-anywhere break-keep hover:text-primary focus-visible:outline-ring"
          >
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-xl @max-2xl:size-8 @max-2xl:rounded-lg",
                quote
                  ? "bg-accent text-primary"
                  : "bg-teal-500/10 text-teal-700 dark:text-teal-300"
              )}
            >
              <Icon
                aria-hidden
                className="size-[18px] stroke-[1.7] @max-2xl:size-4"
              />
            </span>
            <span className="grid min-w-0 gap-1">
              <span className="text-[15px] leading-5 font-semibold tracking-tight">
                {title}
                <LinkPending className="ml-1.5 inline-block align-[-3px]" />
              </span>
              <span className="text-[13px] leading-5 text-muted-foreground @max-2xl:text-xs">
                <span
                  className={cn(
                    "font-medium",
                    quote ? "text-primary" : "text-teal-700 dark:text-teal-300"
                  )}
                >
                  {quote ? "견적서" : "회의록"}
                </span>
                {detail && " · " + detail}
                {doc.row.isCopy && " · 복제본"}
              </span>
            </span>
          </Link>
        </Selectable>
      </TableCell>
      <TableCell className="text-center whitespace-normal tabular-nums @max-2xl:col-start-1 @max-2xl:row-start-2 @max-2xl:text-left">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 wrap-anywhere @2xl:flex-col">
          {quote ? (
            <>
              <span className="text-[15px] font-semibold">
                {formatCurrency(doc.row.total)}
              </span>
              {doc.row.documentNumber && (
                <span className="text-xs text-muted-foreground">
                  문서번호 {doc.row.documentNumber}
                </span>
              )}
            </>
          ) : (
            <>
              <span>
                <span className="mr-1.5 text-xs text-muted-foreground @2xl:sr-only">
                  회의
                </span>
                {meetingDay(doc.row) || "날짜 미정"}
              </span>
              {meetingTime(doc.row) && (
                <span className="text-xs text-muted-foreground">
                  {meetingTime(doc.row)}
                </span>
              )}
            </>
          )}
        </div>
      </TableCell>
      <TableCell className="text-center @max-2xl:col-start-2 @max-2xl:row-span-2 @max-2xl:row-start-2 @max-2xl:text-right">
        {quote ? (
          <StatusBadge status={doc.row.status} />
        ) : (
          <MinutesStatus status={doc.row.status} />
        )}
      </TableCell>
      <TableCell className="text-center text-[13px] text-muted-foreground tabular-nums @max-2xl:col-start-1 @max-2xl:row-start-3 @max-2xl:text-left @max-2xl:text-xs">
        <span className="mr-2 @2xl:sr-only">작성일</span>
        {doc.date ? formatDate(doc.date, "yyyy. MM. dd.") : "미정"}
      </TableCell>
      <TableCell className="text-center @max-2xl:col-start-2 @max-2xl:row-start-1 @max-2xl:-mt-2 @max-2xl:-mr-2 @max-2xl:self-start @max-2xl:justify-self-end">
        {quote ? (
          <QuoteRowMenu
            quote={doc.row}
            onDuplicate={openDraft}
            onDelete={moveProjectItem}
          />
        ) : (
          <MinutesRowMenu row={doc.row} />
        )}
      </TableCell>
    </TableRow>
  )
}
