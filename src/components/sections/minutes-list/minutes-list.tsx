"use client"

import { NotebookText, Plus, RotateCcw, SearchX } from "lucide-react"
import { useRef, useState } from "react"

import { EmptyState } from "@/components/common/empty-state"
import { ListSearch } from "@/components/common/list-search"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { useMinutesPreviews } from "@/components/providers/minutes-preview-provider"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { BulkMoveBar } from "@/components/sections/trash/bulk-move"
import { Button } from "@/components/ui/button"
import { useSelection } from "@/hooks/use-selection"
import { formatNumber } from "@/lib/format"
import { matchesMinutes, type MinutesListRow } from "@/lib/minutes/list"
import { canMove, selectionKey } from "@/lib/quote/selection"

import { MinutesTable } from "./minutes-table"

function NewMinutesButton() {
  const { openMinutesDraft } = useMinutesPreviews()
  const { opening } = useQuotePreviews()
  return (
    <Button
      type="button"
      size="lg"
      className="font-semibold"
      disabled={opening}
      onClick={openMinutesDraft}
    >
      <Plus aria-hidden className="size-[18px]" />새 회의록
    </Button>
  )
}

export function MinutesList({ rows }: { rows: MinutesListRow[] }) {
  const [search, setSearch] = useState("")
  const searchRef = useRef<HTMLInputElement>(null)
  const query = search.trim()
  const visible = rows.filter((row) => matchesMinutes(row, query))
  const selection = useSelection<MinutesListRow>(visible, selectionKey, canMove)
  const Icon = query ? SearchX : NotebookText

  function clearSearch() {
    setSearch("")
    searchRef.current?.focus()
  }

  return (
    <>
      <OperatorPageHeader
        title="회의록"
        className="min-w-0 flex-1 flex-row items-center justify-between gap-2 sm:items-center"
        actions={<NewMinutesButton />}
      />
      <div className="@container flex min-w-0 flex-1 flex-col gap-4 rounded-b-2xl bg-background/70 px-4 py-5 lg:gap-5 lg:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h2
            className="flex items-baseline gap-2 text-lg font-semibold tracking-tight"
            aria-live="polite"
          >
            {query ? "검색 결과" : "전체 회의록"}
            <span className="text-base font-bold text-primary tabular-nums">
              {formatNumber(visible.length)}건
            </span>
          </h2>
          <ListSearch
            searchRef={searchRef}
            value={search}
            onChange={setSearch}
            onClear={clearSearch}
            label="회의명, 프로젝트, 작성자 검색"
            placeholder="회의명·프로젝트·작성자 검색"
          />
        </div>
        <BulkMoveBar selection={selection} focusRef={searchRef} />
        {visible.length ? (
          <MinutesTable rows={visible} selection={selection} />
        ) : (
          <div className="flex flex-1 flex-col justify-center py-10 break-keep">
            <EmptyState
              className="gap-5 border-0 p-0"
              illustration={
                <span className="flex size-16 items-center justify-center rounded-2xl bg-accent text-primary">
                  <Icon className="size-8" aria-hidden />
                </span>
              }
              title={query ? "검색 결과가 없습니다" : "아직 회의록이 없습니다"}
              description={
                query
                  ? "회의명, 프로젝트 또는 작성자를 다시 확인해 주세요."
                  : "새 회의록을 만들어 첫 회의를 기록해 보세요."
              }
              action={
                query ? (
                  <Button
                    type="button"
                    size="lg"
                    variant="outline"
                    onClick={clearSearch}
                  >
                    <RotateCcw aria-hidden />
                    검색 초기화
                  </Button>
                ) : (
                  <NewMinutesButton />
                )
              }
            />
          </div>
        )}
      </div>
    </>
  )
}
