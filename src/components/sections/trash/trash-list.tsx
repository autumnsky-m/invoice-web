"use client"

import { meetingDay, meetingTime } from "@/lib/minutes/list"
import { guardNavigation } from "@/hooks/use-unsaved-guard"
import {
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  FolderClosed,
  NotebookText,
  Trash2,
} from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useId, useRef, useState } from "react"

import { EmptyState } from "@/components/common/empty-state"
import { Selectable } from "@/components/common/selection-bar"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import {
  Table,
  TableHeader,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui/table"
import { useSelection, type SelectionControl } from "@/hooks/use-selection"
import {
  formatCurrency,
  formatDate,
  formatKoreaDateTime,
  formatNumber,
} from "@/lib/format"
import { normalizeProjectName } from "@/lib/quote/projects"
import { trashNameOf, type TrashItem } from "@/lib/quote/selection"
import {
  DAY_MS,
  documentCounts,
  expiresAt,
  RETENTION_DAYS,
  type TrashBatch,
} from "@/lib/quote/trash"
import { cn } from "@/lib/utils"

import { BulkTrashBar, TrashActions } from "./trash-actions"

function Remaining({ batch, now }: { batch: TrashBatch; now: number }) {
  const deadline = expiresAt(batch)
  const left = Math.max(0, deadline - now)
  const days = Math.ceil(left / DAY_MS)
  const hours = Math.ceil(left / 3_600_000)
  const label =
    left === 0
      ? "보관 기간 만료"
      : left <= DAY_MS
        ? hours <= 1
          ? "1시간 이내"
          : hours + "시간 남음"
        : days + "일 남음"
  const when = formatKoreaDateTime(deadline)
  return (
    <time
      dateTime={new Date(deadline).toISOString()}
      title={when + " 영구 삭제 예정 (한국 시간)"}
      className={cn(
        "inline-flex items-center rounded-md bg-muted px-2.5 py-1 text-[13px] font-medium text-muted-foreground tabular-nums",
        days <= 7 && "bg-warning text-warning-foreground",
        days <= 1 && "bg-destructive/10 text-rose-800"
      )}
    >
      {label}
      <span className="sr-only">, {when} 영구 삭제 예정</span>
    </time>
  )
}

const itemKey = ({ batch, child }: TrashItem) => child?.id ?? batch.id

export function TrashList({
  trash,
  activeNames,
  serverNow,
}: {
  trash: TrashBatch[]
  activeNames: string[]
  serverNow: number
}) {
  const router = useRouter()
  const folderId = useSearchParams().get("folder")
  const current = trash.find((batch) => batch.id === folderId && batch.folder)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [clock, setClock] = useState({ base: serverNow, now: serverNow })
  const now = clock.base === serverNow ? clock.now : serverNow

  useEffect(() => {
    if (folderId && !current) router.replace("/trash", { scroll: false })
  }, [folderId, current, router])

  useEffect(() => {
    if (!trash.length) return
    // 남은 시간은 서버 시각을 기준으로 표시하고, 삭제 여부는 서버에서 다시 판정합니다.
    const start = performance.now()
    const deadline = Math.min(...trash.map(expiresAt))
    const update = () => {
      const next = serverNow + performance.now() - start
      setClock({ base: serverNow, now: next })
      if (next >= deadline) router.refresh()
    }
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh()
    }
    const timer = window.setInterval(update, 60_000)
    const timeout = window.setTimeout(
      refresh,
      Math.min(deadline - serverNow, 2_147_000_000)
    )
    document.addEventListener("visibilitychange", refresh)
    return () => {
      window.clearTimeout(timeout)
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [trash, serverNow, router])

  const previous = useRef(trash)
  useEffect(() => {
    if (previous.current === trash) return
    previous.current = trash
    const frame = requestAnimationFrame(() => {
      if (document.activeElement === document.body) titleRef.current?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [trash])
  const names = new Set(activeNames)
  const items: TrashItem[] = current
    ? [...current.quotes, ...current.minutes].map((child) => ({
        batch: current,
        child,
      }))
    : trash.map((batch) => ({ batch }))
  const selection = useSelection(items, itemKey)

  return (
    <>
      <OperatorPageHeader
        title={
          current ? (
            <span className="flex min-w-0 flex-col items-start gap-1 md:flex-row md:items-center md:gap-3">
              <Link
                onNavigate={guardNavigation}
                href="/trash"
                className="inline-flex shrink-0 items-center gap-1 rounded-sm text-sm font-medium text-muted-foreground hover:text-primary focus-visible:outline-ring md:text-lg"
              >
                <ChevronLeft aria-hidden className="size-4 md:hidden" />
                휴지통
              </Link>
              <ChevronRight
                aria-hidden
                className="hidden size-4 shrink-0 text-muted-foreground md:block"
              />
              <span
                title={current.folder}
                className="line-clamp-2 min-w-0 text-lg wrap-anywhere break-keep md:block md:truncate md:text-2xl"
              >
                {current.folder}
              </span>
            </span>
          ) : (
            "휴지통"
          )
        }
      />
      <div className="@container flex min-w-0 flex-1 flex-col gap-4 rounded-b-2xl bg-background/70 px-4 py-5 lg:gap-5 lg:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
          <h2
            ref={titleRef}
            tabIndex={-1}
            className="flex items-baseline gap-2 text-lg font-semibold tracking-tight outline-none"
          >
            {current ? "폴더 내 문서" : "삭제한 항목"}
            <span className="text-base font-bold text-primary tabular-nums">
              {formatNumber(items.length)}
              {current ? "건" : "개"}
            </span>
          </h2>
          <p className="flex items-start gap-1.5 text-sm leading-6 break-keep text-muted-foreground">
            <Clock3 aria-hidden className="mt-1 size-4 shrink-0" />
            휴지통으로 옮긴 뒤 {RETENTION_DAYS}일이 지나면 자동으로 영구
            삭제됩니다.
          </p>
        </div>
        <BulkTrashBar selection={selection} focusRef={titleRef} />
        {items.length === 0 ? (
          <EmptyState
            illustration={
              <span className="mb-1 flex size-16 items-center justify-center rounded-2xl bg-accent text-primary">
                <Trash2 aria-hidden className="size-8 stroke-[1.6]" />
              </span>
            }
            title={current ? "빈 폴더입니다" : "휴지통이 비어 있습니다"}
            description={
              current
                ? "휴지통에서 이 폴더를 복원하거나 영구 삭제할 수 있습니다."
                : "삭제한 프로젝트 폴더와 견적, 회의록이 여기에 표시됩니다."
            }
            className="min-h-80 rounded-2xl border-solid bg-card px-5 break-keep shadow-xs"
          />
        ) : (
          <div className="overflow-clip rounded-2xl border bg-card shadow-xs">
            <Table
              aria-label={current ? "삭제한 폴더 내 문서" : "삭제한 항목"}
              className="table-fixed @max-4xl:block"
            >
              <TableHeader className="bg-muted/80 @max-4xl:sr-only [&_th]:h-11 [&_th]:text-[13px] [&_th]:text-muted-foreground">
                <TableRow>
                  <TableHead className="pl-5">이름</TableHead>
                  <TableHead className="w-20">종류</TableHead>
                  <TableHead className="w-24">삭제한 사람</TableHead>
                  <TableHead className="w-44">이동 일시</TableHead>
                  <TableHead className="w-28">남은 기간</TableHead>
                  <TableHead className="w-52 pr-6 text-right">
                    <span className="sr-only">작업</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="@max-4xl:block">
                {items.map(({ batch, child }) => (
                  <TrashRow
                    key={
                      batch.id +
                      (child
                        ? ("writtenOn" in child ? "m" : "q") + child.id
                        : documentCounts(batch))
                    }
                    batch={batch}
                    child={child}
                    names={names}
                    now={now}
                    selection={selection}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </>
  )
}

function TrashRow({
  batch,
  child,
  names,
  now,
  selection,
}: TrashItem & {
  names: Set<string>
  now: number
  selection: SelectionControl<TrashItem>
}) {
  const folder = child ? undefined : batch.folder
  const detailsId = useId()
  const row = child ?? batch.quotes[0] ?? batch.minutes[0]
  const isMinutes = !!row && "writtenOn" in row
  const kind = folder ? "폴더" : isMinutes ? "회의록" : "견적서"
  const name = trashNameOf({ batch, child })
  const destination =
    folder ?? normalizeProjectName(isMinutes ? row.project : row.title)
  const Icon = folder ? FolderClosed : isMinutes ? NotebookText : FileText
  const subtitle = folder
    ? documentCounts(batch)
    : isMinutes
      ? [
          row.isCopy && "복제본",
          !child && row.project,
          row.author && "작성자 " + row.author,
          [meetingDay(row) || "회의일 미정", meetingTime(row)]
            .filter(Boolean)
            .join(" "),
        ]
          .filter(Boolean)
          .join(" · ")
      : [
          [
            row.isCopy && "복제본",
            row.clientName,
            row.documentNumber,
            !child && row.alias && row.title,
          ]
            .filter(Boolean)
            .join(" · "),
          formatDate(row.issueDate, "yyyy. MM. dd.") +
            " · " +
            formatCurrency(row.total),
        ]
          .filter(Boolean)
          .join("\n")
  const label = (
    <>
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground",
          folder && "bg-accent text-primary"
        )}
      >
        <Icon aria-hidden className="size-5 stroke-[1.7]" />
      </span>
      <span className="grid min-w-0 gap-1 @max-4xl:flex-1">
        <span className="text-[15px] leading-5 font-semibold tracking-tight wrap-anywhere break-keep">
          {name}
        </span>
        <span
          id={detailsId}
          className="text-[13px] leading-5 font-normal wrap-anywhere break-keep whitespace-pre-line text-muted-foreground tabular-nums"
        >
          <span className="@4xl:hidden">{kind} · </span>
          {subtitle}
        </span>
      </span>
    </>
  )
  return (
    <TableRow
      data-state={
        selection.active && selection.isSelected({ batch, child })
          ? "selected"
          : undefined
      }
      className="@max-4xl:grid @max-4xl:grid-cols-[minmax(0,1fr)_auto] @max-4xl:items-center @max-4xl:gap-y-2 @max-4xl:p-4 @max-4xl:[&_td]:p-0"
    >
      <TableCell className="py-4 pl-5 whitespace-normal @max-4xl:col-span-2 @max-4xl:row-start-1 @max-4xl:pb-1!">
        <Selectable selection={selection} item={{ batch, child }} name={name}>
          {folder && (batch.quotes.length || batch.minutes.length) ? (
            <Link
              onNavigate={guardNavigation}
              href={`/trash?folder=${batch.id}`}
              aria-label={name + " 폴더 열기"}
              className="flex min-w-0 items-center gap-3 rounded-lg hover:text-primary focus-visible:outline-ring"
            >
              {label}
              <ChevronRight
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
              />
            </Link>
          ) : (
            <span className="flex min-w-0 items-center gap-3">{label}</span>
          )}
        </Selectable>
      </TableCell>
      <TableCell className="text-muted-foreground @max-4xl:sr-only">
        {kind}
      </TableCell>
      <TableCell className="wrap-anywhere whitespace-normal @max-4xl:col-start-1 @max-4xl:row-start-2 @max-4xl:text-[13px] @max-4xl:text-muted-foreground">
        <span className="mr-2 @4xl:sr-only">삭제한 사람</span>
        {batch.actor}
      </TableCell>
      <TableCell className="text-[13px] text-muted-foreground tabular-nums @max-4xl:col-start-1 @max-4xl:row-start-3">
        <span className="mr-2 @max-xs:sr-only @4xl:sr-only">이동 일시</span>
        <time dateTime={new Date(batch.deletedAt).toISOString()}>
          {formatKoreaDateTime(batch.deletedAt)}
        </time>
      </TableCell>
      <TableCell className="@max-4xl:col-start-2 @max-4xl:row-span-2 @max-4xl:row-start-2">
        <Remaining batch={batch} now={now} />
      </TableCell>
      <TableCell className="pr-4 @max-4xl:col-span-2 @max-4xl:row-start-4 @max-4xl:pt-2!">
        <TrashActions
          name={name}
          batch={batch}
          child={child}
          destination={destination}
          detailsId={detailsId}
          details={
            folder
              ? "이동 일시 " + formatKoreaDateTime(batch.deletedAt)
              : subtitle
          }
          merge={names.has(destination)}
        />
      </TableCell>
    </TableRow>
  )
}
