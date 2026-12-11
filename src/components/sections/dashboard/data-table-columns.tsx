"use client"

import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
} from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatCurrency, formatDate } from "@/lib/format"
import {
  type Order,
  type OrderStatus,
  orderStatusLabel,
} from "@/lib/mock/dashboard"

/**
 * TanStack Table v9 — 사용할 기능만 명시적으로 등록합니다.
 * (컴포넌트 밖에 두어 참조가 바뀌지 않도록 유지)
 */
export const orderTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
})

const columnHelper = createColumnHelper<typeof orderTableFeatures, Order>()

const statusVariant: Record<
  OrderStatus,
  "default" | "secondary" | "outline" | "destructive"
> = {
  paid: "default",
  shipped: "secondary",
  pending: "outline",
  cancelled: "destructive",
}

/** 정렬 가능한 헤더 버튼 */
function SortableHeader({
  title,
  sorted,
  onClick,
}: {
  title: string
  sorted: false | "asc" | "desc"
  onClick?: (event: unknown) => void
}) {
  const Icon =
    sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown

  return (
    <Button variant="ghost" size="sm" className="-ml-2.5" onClick={onClick}>
      {title}
      <Icon data-icon="inline-end" className="text-muted-foreground" />
    </Button>
  )
}

export const orderColumns = columnHelper.columns([
  columnHelper.accessor("id", {
    header: "주문 번호",
    cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    sortFn: "alphanumeric",
  }),
  // 값은 "이름 이메일"로 묶어 전체 검색이 이메일에도 걸리게 하고, 화면은 row.original로 그립니다.
  columnHelper.accessor((row) => `${row.customer} ${row.email}`, {
    id: "customer",
    header: ({ column }) => (
      <SortableHeader
        title="고객"
        sorted={column.getIsSorted()}
        onClick={column.getToggleSortingHandler()}
      />
    ),
    cell: ({ row }) => (
      <div>
        <p className="font-medium">{row.original.customer}</p>
        <p className="text-xs text-muted-foreground">{row.original.email}</p>
      </div>
    ),
    sortFn: "alphanumeric",
  }),
  columnHelper.accessor("status", {
    header: "상태",
    cell: (info) => (
      <Badge variant={statusVariant[info.getValue()]}>
        {orderStatusLabel[info.getValue()]}
      </Badge>
    ),
    enableGlobalFilter: false,
  }),
  columnHelper.accessor("createdAt", {
    header: ({ column }) => (
      <SortableHeader
        title="주문일"
        sorted={column.getIsSorted()}
        onClick={column.getToggleSortingHandler()}
      />
    ),
    cell: (info) => formatDate(info.getValue()),
    sortFn: "alphanumeric",
    enableGlobalFilter: false,
  }),
  columnHelper.accessor("amount", {
    header: ({ column }) => (
      <div className="flex justify-end">
        <SortableHeader
          title="금액"
          sorted={column.getIsSorted()}
          onClick={column.getToggleSortingHandler()}
        />
      </div>
    ),
    cell: (info) => (
      <div className="text-right tabular-nums">
        {formatCurrency(info.getValue())}
      </div>
    ),
    sortFn: "basic",
    enableGlobalFilter: false,
  }),
])
