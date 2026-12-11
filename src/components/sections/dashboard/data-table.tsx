"use client"

import {
  FlexRender,
  type PaginationState,
  type Updater,
  useTable,
} from "@tanstack/react-table"
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  SearchX,
} from "lucide-react"
import { useState } from "react"
import useLocalStorageState from "use-local-storage-state"
import { useDebounceValue } from "usehooks-ts"

import { EmptyState } from "@/components/common/empty-state"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { Order } from "@/lib/mock/dashboard"

import { orderColumns, orderTableFeatures } from "./data-table-columns"

const PAGE_SIZE_OPTIONS = [10, 20, 50]

/**
 * 주문 데이터 테이블 (TanStack Table v9)
 * - 정렬: 헤더 클릭
 * - 검색: usehooks-ts `useDebounceValue`로 입력 후 300ms 뒤 필터링
 * - 페이지 크기: use-local-storage-state로 저장 → 새로고침해도 유지
 */
export function OrdersDataTable({ data }: { data: Order[] }) {
  // 입력창 값은 즉시 반영, 실제 필터링은 300ms 지연
  const [search, setSearch] = useState("")
  const [debouncedSearch] = useDebounceValue(search, 300)

  const [pageSize, setPageSize] = useLocalStorageState(
    "orders-table:page-size",
    {
      defaultValue: PAGE_SIZE_OPTIONS[0],
    }
  )
  const [pageIndex, setPageIndex] = useState(0)
  const pagination: PaginationState = { pageIndex, pageSize }

  function handlePaginationChange(updater: Updater<PaginationState>) {
    const next = typeof updater === "function" ? updater(pagination) : updater
    setPageIndex(next.pageIndex)
    setPageSize(next.pageSize)
  }

  const table = useTable({
    features: orderTableFeatures,
    columns: orderColumns,
    data,
    globalFilterFn: "includesString",
    state: { globalFilter: debouncedSearch, pagination },
    onPaginationChange: handlePaginationChange,
  })

  const rows = table.getRowModel().rows
  const totalRows = table.getFilteredRowModel().rows.length
  const pageCount = Math.max(table.getPageCount(), 1)

  return (
    <Card>
      <CardHeader>
        <CardTitle>최근 주문</CardTitle>
        <CardDescription>
          총 {totalRows}건 · 헤더를 눌러 정렬할 수 있습니다.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 검색 */}
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="주문 번호, 고객명, 이메일 검색"
            className="pl-8"
            aria-label="주문 검색"
          />
        </div>

        {/* 표 */}
        {rows.length > 0 ? (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id}>
                        {header.isPlaceholder ? null : (
                          <FlexRender header={header} />
                        )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getAllCells().map((cell) => (
                      <TableCell key={cell.id}>
                        <FlexRender cell={cell} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState
            icon={SearchX}
            title="검색 결과가 없습니다"
            description="다른 검색어를 입력해 보세요."
            action={
              <Button variant="outline" size="sm" onClick={() => setSearch("")}>
                검색 초기화
              </Button>
            }
          />
        )}

        {/* 페이지 이동 */}
        <div className="flex flex-col-reverse items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            페이지당
            <Select
              value={pageSize}
              onValueChange={(value) => value && table.setPageSize(value)}
              items={PAGE_SIZE_OPTIONS.map((size) => ({
                label: `${size}개`,
                value: size,
              }))}
            >
              <SelectTrigger
                size="sm"
                className="w-20"
                aria-label="페이지당 행 수"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <SelectItem key={size} value={size}>
                    {size}개
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground tabular-nums">
              {pageIndex + 1} / {pageCount} 페이지
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => table.firstPage()}
              disabled={!table.getCanPreviousPage()}
              aria-label="첫 페이지"
            >
              <ChevronsLeft />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              aria-label="이전 페이지"
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              aria-label="다음 페이지"
            >
              <ChevronRight />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => table.lastPage()}
              disabled={!table.getCanNextPage()}
              aria-label="마지막 페이지"
            >
              <ChevronsRight />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
