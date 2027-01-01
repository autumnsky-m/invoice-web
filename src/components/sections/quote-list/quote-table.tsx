import { FlexRender, useTable } from "@tanstack/react-table"
import { useEffect, useRef, type RefObject } from "react"

import { Selectable } from "@/components/common/selection-bar"
import { moveProjectItem } from "@/components/sections/trash/trash-operations"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { SelectionControl } from "@/hooks/use-selection"
import { quoteDisplayName } from "@/lib/quote/projects"
import type { QuoteListRow } from "@/lib/quote/types"
import { cn } from "@/lib/utils"

import {
  columnStyles,
  quoteColumns,
  quoteTableFeatures,
} from "./quote-list-columns"
import { QuoteRowMenu } from "./quote-row-menu"

export function QuoteTable({
  data,
  searchRef,
  selection,
}: {
  data: QuoteListRow[]
  searchRef: RefObject<HTMLInputElement | null>
  selection: SelectionControl<QuoteListRow>
}) {
  const { openDraft, opening } = useQuotePreviews()
  const listRef = useRef<HTMLDivElement>(null)
  const table = useTable({
    features: quoteTableFeatures,
    columns: quoteColumns,
    data,
    getRowId: (row) => row.id,
    initialState: { sorting: [{ id: "issueDate", desc: true }] },
  })
  const rows = table.getRowModel().rows
  const deletedIndex = useRef<number | null>(null)
  async function deleteQuote(row: QuoteListRow) {
    if (row.status === "published") return false
    deletedIndex.current = rows.findIndex((item) => item.id === row.id)
    const done = await moveProjectItem(row)
    if (!done) deletedIndex.current = null
    else if (rows.length === 1)
      requestAnimationFrame(() => searchRef.current?.focus())
    return done
  }

  // 삭제한 행과 확인 창이 사라진 뒤, 바뀐 목록에서 키보드 탐색을 이어 갑니다.
  useEffect(() => {
    const position = deletedIndex.current
    if (position === null) return
    const frame = requestAnimationFrame(() => {
      deletedIndex.current = null
      const links =
        listRef.current?.querySelectorAll<HTMLAnchorElement>("tbody a")
      const next =
        links?.[position] ??
        links?.[position - 1] ??
        searchRef.current ??
        listRef.current?.querySelector("button")
      next?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [data, searchRef])

  return (
    <div
      ref={listRef}
      className="overflow-clip rounded-2xl border bg-card shadow-xs"
    >
      <Table
        aria-label="견적 목록"
        aria-busy={opening}
        className="table-fixed @max-2xl:block"
      >
        <TableHeader className="border-y bg-muted/80 @max-2xl:sr-only">
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => (
                <TableHead
                  key={header.id}
                  aria-sort={
                    header.column.id === "issueDate" ? "descending" : undefined
                  }
                  className={cn(
                    "h-11 font-semibold text-muted-foreground",
                    columnStyles[header.column.id]
                  )}
                >
                  <FlexRender header={header} />
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody className="@max-2xl:block @max-2xl:border-t">
          {rows.map((row) => (
            <TableRow
              key={row.id}
              data-state={
                selection.active && selection.isSelected(row.original)
                  ? "selected"
                  : undefined
              }
              className="focus-within:bg-accent/30 hover:bg-accent/30 @max-2xl:grid @max-2xl:grid-cols-[minmax(0,1fr)_minmax(4rem,35%)_1.75rem] @max-2xl:items-center @max-2xl:gap-x-2 @max-2xl:gap-y-2 @max-2xl:px-4 @max-2xl:py-4"
            >
              {row.getAllCells().map((cell) => (
                <TableCell
                  key={cell.id}
                  className={cn(
                    "min-w-0 @max-2xl:p-0 @2xl:h-[72px] @2xl:py-3",
                    columnStyles[cell.column.id],
                    cell.column.id === "total" &&
                      "text-[15px] font-semibold tracking-tight @2xl:@max-4xl:text-sm",
                    cell.column.id === "issueDate" && "text-muted-foreground"
                  )}
                >
                  {cell.column.id === "actions" ? (
                    <QuoteRowMenu
                      quote={row.original}
                      onDuplicate={openDraft}
                      onDelete={deleteQuote}
                    />
                  ) : cell.column.id === "title" ? (
                    <Selectable
                      selection={selection}
                      item={row.original}
                      name={quoteDisplayName(row.original)}
                    >
                      <FlexRender cell={cell} />
                    </Selectable>
                  ) : (
                    <FlexRender cell={cell} />
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
