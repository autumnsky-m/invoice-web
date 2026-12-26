"use client"

import { ChevronRight, Plus, Search, X } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState, type RefObject } from "react"
import { useDebounceValue } from "usehooks-ts"

import { NewQuoteButton } from "@/components/layout/new-quote-button"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { QuoteListEmpty } from "@/components/layout/quote-list-empty"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { useRefreshOnReturn } from "@/hooks/use-refresh-on-return"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatNumber } from "@/lib/format"
import {
  groupProjects,
  matchesProjectText,
  matchesQuote,
} from "@/lib/quote/projects"
import type { ProjectFolder, QuoteListRow } from "@/lib/quote/types"

import { NewFolderDialog, ProjectFolders } from "./project-folders"
import { QuoteTable } from "./quote-table"

export function QuoteList({
  quotes,
  manualFolders,
}: {
  quotes: QuoteListRow[]
  manualFolders: { name: string; version: string }[]
}) {
  const { activeProject, restoringProject } = useQuotePreviews()
  const router = useRouter()
  const hasProject = useSearchParams().has("project")
  useRefreshOnReturn()

  const searchRef = useRef<HTMLInputElement>(null)
  // 다시 읽어도 견적과 별칭이 같으면 초점을 옮기지 않습니다.
  const listed = quotes.map((q) => `${q.id}:${q.alias ?? ""}`).join("\n")
  const previousListed = useRef(listed)

  // 검색 중 별칭이 바뀌어 원래 더보기 버튼까지 사라지면 검색창으로 돌아갑니다.
  useEffect(() => {
    if (previousListed.current === listed) return
    previousListed.current = listed
    const frame = requestAnimationFrame(() => {
      if (searchRef.current?.value && document.activeElement === document.body)
        searchRef.current.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [listed])

  const versions = new Map(manualFolders.map((f) => [f.name, f.version]))
  const { folders, unfiled } = groupProjects(quotes, [...versions.keys()])
  const current = folders.find((folder) => folder.name === activeProject)

  // 같은 탭의 탐색 위치를 읽은 뒤 존재하지 않는 폴더 주소만 정리합니다.
  useEffect(() => {
    if (!restoringProject && hasProject && !current)
      router.replace("/quotes", { scroll: false })
  }, [restoringProject, hasProject, current, router])

  if (restoringProject) return null

  return (
    <ProjectBrowser
      key={current?.name ?? ""}
      folders={folders.map((folder) => ({
        ...folder,
        version: versions.get(folder.name),
      }))}
      current={current}
      unfiled={unfiled}
      all={quotes}
      searchRef={searchRef}
    />
  )
}

function ProjectBrowser({
  folders,
  current,
  unfiled,
  all,
  searchRef,
}: {
  searchRef: RefObject<HTMLInputElement | null>
  folders: ProjectFolder[]
  current?: ProjectFolder
  unfiled: QuoteListRow[]
  all: QuoteListRow[]
}) {
  const [search, setSearch] = useState("")
  const [query] = useDebounceValue(search.trim(), 250)
  const filteredFolders = current
    ? []
    : folders.filter(
        (folder) =>
          !query ||
          matchesProjectText(folder.name, query) ||
          folder.quotes.some((row) => matchesQuote(row, query))
      )
  const source = current?.quotes ?? (query ? all : unfiled)
  const visible = query
    ? source.filter((row) => matchesQuote(row, query))
    : source
  const heading = current ? "견적서" : "프로젝트 폴더"

  function clearSearch() {
    setSearch("")
    searchRef.current?.focus()
  }

  return (
    <>
      <OperatorPageHeader
        title={
          current ? (
            <span className="flex min-w-0 flex-col items-start gap-1 md:flex-row md:items-center md:gap-3">
              <Link
                href="/quotes"
                className="inline-flex shrink-0 items-center gap-1 rounded-sm text-sm font-medium text-muted-foreground hover:text-primary focus-visible:outline-ring md:text-lg"
              >
                <ChevronRight
                  aria-hidden
                  className="size-3.5 rotate-180 md:hidden"
                />
                프로젝트
              </Link>
              <ChevronRight
                aria-hidden
                className="hidden size-4 shrink-0 text-muted-foreground md:block"
              />
              <span
                title={current.name}
                className="line-clamp-2 min-w-0 text-lg wrap-anywhere break-keep md:block md:truncate md:text-2xl"
              >
                {current.name}
              </span>
            </span>
          ) : (
            <span className="whitespace-nowrap max-[375px]:text-base">
              프로젝트
            </span>
          )
        }
        className="min-w-0 flex-1 flex-row items-center justify-between gap-2 sm:items-center [&>div:last-child]:shrink-0"
        actions={
          <>
            {!current && <NewFolderDialog folders={folders} />}
            <NewQuoteButton
              size="lg"
              className="h-10 font-semibold max-[375px]:px-2 max-sm:gap-1 max-sm:px-2.5 sm:px-4 max-[375px]:[&_svg]:hidden"
            >
              <Plus aria-hidden className="size-[18px]" />새 견적
            </NewQuoteButton>
          </>
        }
      />
      <div className="@container flex min-w-0 flex-1 flex-col gap-4 rounded-b-2xl bg-background/70 px-4 py-5 lg:gap-5 lg:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h2 className="flex items-baseline gap-2 text-lg font-semibold tracking-tight">
            {heading}
            <span className="text-base font-bold text-primary tabular-nums">
              {formatNumber(current ? visible.length : filteredFolders.length)}
              {current ? "건" : ""}
            </span>
          </h2>
          <div role="search" className="relative w-full @lg:w-[22rem]">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-[17px] -translate-y-1/2 text-muted-foreground"
            />
            <Input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && !event.nativeEvent.isComposing)
                  clearSearch()
              }}
              aria-label={
                current ? "폴더 내 검색" : "프로젝트명, 견적명, 광고주 검색"
              }
              placeholder={
                current
                  ? "폴더 내 견적명, 광고주 검색"
                  : "프로젝트·견적명·광고주 검색"
              }
              className="rounded-[10px] border-input/75 pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden"
            />
            {search && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="검색어 지우기"
                onClick={clearSearch}
                className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
              >
                <X aria-hidden />
              </Button>
            )}
          </div>
          <span role="status" className="sr-only">
            {query &&
              `검색 결과 폴더 ${filteredFolders.length}개, 견적 ${visible.length}건`}
          </span>
        </div>
        {filteredFolders.length > 0 && (
          <ProjectFolders folders={filteredFolders} searchRef={searchRef} />
        )}
        {!current && !query && !folders.length && unfiled.length > 0 && (
          <p className="rounded-xl border border-dashed bg-card p-5 text-center text-muted-foreground">
            행사명을 입력하고 견적을 저장하면 프로젝트 폴더가 만들어집니다.
          </p>
        )}
        {visible.length > 0 ? (
          <section
            aria-label={
              current ? "폴더 내 견적" : query ? "검색된 견적" : "미분류 견적"
            }
            className="min-w-0"
          >
            {!current && (
              <h2 className="mt-2 mb-3.5 flex items-baseline gap-2 text-lg font-semibold tracking-tight">
                {query ? "검색된 견적" : "미분류 견적"}
                <span className="text-base font-bold text-primary tabular-nums">
                  {formatNumber(visible.length)}건
                </span>
              </h2>
            )}
            <QuoteTable data={visible} searchRef={searchRef} />
          </section>
        ) : (
          !filteredFolders.length && (
            <QuoteListEmpty
              inProject={!!current}
              onClear={query ? clearSearch : undefined}
            />
          )
        )}
      </div>
    </>
  )
}
