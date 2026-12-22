"use client"

import {
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  FolderClosed,
  Trash2,
} from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useId, useRef, useState } from "react"

import { EmptyState } from "@/components/common/empty-state"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { useMemberPreview } from "@/components/providers/member-preview-provider"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import {
  Table,
  TableHeader,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui/table"
import {
  formatCurrency,
  formatDate,
  formatKoreaDateTime,
  formatNumber,
} from "@/lib/format"
import { withdrawnName } from "@/lib/members"
import {
  groupProjects,
  normalizeProjectName,
  quoteDisplayName,
} from "@/lib/quote/projects"
import {
  DAY_MS,
  expiresAt,
  projectRows,
  RETENTION_DAYS,
  type TrashBatch,
} from "@/lib/quote/trash"
import type { QuoteListRow } from "@/lib/quote/types"
import { cn } from "@/lib/utils"

import { TrashActions } from "./trash-actions"

function Remaining({ batch, now }: { batch: TrashBatch; now: number }) {
  const deadline = expiresAt(batch)
  const left = Math.max(0, deadline - now)
  const days = Math.ceil(left / DAY_MS)
  const hours = Math.ceil(left / 3_600_000)
  const label =
    left <= DAY_MS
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

type Item = { batch: TrashBatch; child?: TrashBatch["quotes"][number] }

export function TrashList({ quotes }: { quotes: QuoteListRow[] }) {
  const { viewer, members } = useMemberPreview()
  const previews = useQuotePreviews()
  const { trash, manualNames } = previews
  const router = useRouter()
  const folderId = useSearchParams().get("folder")
  const current = trash.find((batch) => batch.id === folderId && batch.folder)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    if (folderId && !current) router.replace("/trash", { scroll: false })
  }, [folderId, current, router])

  useEffect(() => {
    if (!trash.length) return
    const update = () => setNow(Date.now())
    const timer = window.setInterval(update, 60_000)
    window.addEventListener("focus", update)
    document.addEventListener("visibilitychange", update)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener("focus", update)
      document.removeEventListener("visibilitychange", update)
    }
  }, [trash.length])

  const previous = useRef(trash)
  useEffect(() => {
    if (previous.current === trash) return
    previous.current = trash
    const frame = requestAnimationFrame(() => {
      if (document.activeElement === document.body) titleRef.current?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [trash])
  const { folders } = groupProjects(projectRows(quotes, previews), manualNames)
  const names = new Set(folders.map((folder) => folder.name))
  const items: Item[] = current
    ? current.quotes.map((child) => ({ batch: current, child }))
    : trash.map((batch) => ({ batch }))
  const actors = new Map(
    [...members, viewer].map((member) => [member.id, member.name])
  )

  return (
    <>
      <OperatorPageHeader
        title={
          current ? (
            <span className="flex min-w-0 flex-col items-start gap-1 md:flex-row md:items-center md:gap-3">
              <Link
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
            {current ? "폴더 내 견적" : "삭제한 항목"}
            <span className="text-base font-bold text-primary tabular-nums">
              {formatNumber(items.length)}
              {current ? "건" : "개"}
            </span>
          </h2>
          <p className="flex items-start gap-1.5 text-sm leading-6 break-keep text-muted-foreground">
            <Clock3 aria-hidden className="mt-1 size-4 shrink-0" />
            이동 후 {RETENTION_DAYS}일이 지나면 자동으로 영구 삭제됩니다.
          </p>
        </div>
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
                : "프로젝트에서 삭제한 폴더와 견적이 여기에 표시됩니다."
            }
            className="min-h-80 rounded-2xl border-solid bg-card px-5 break-keep shadow-xs"
          />
        ) : (
          <div className="overflow-clip rounded-2xl border bg-card shadow-xs">
            <Table
              aria-label={current ? "삭제한 폴더 내 견적" : "삭제한 항목"}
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
                    key={batch.id + (child?.row.id ?? "")}
                    batch={batch}
                    child={child}
                    actor={actors.get(batch.deletedBy) || withdrawnName}
                    names={names}
                    now={now}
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
  actor,
  names,
  now,
}: Item & { actor: string; names: Set<string>; now: number }) {
  const folder = child ? undefined : batch.folder
  const detailsId = useId()
  const item = child ?? batch.quotes[0]
  const quote = item?.row
  const name = folder ?? quoteDisplayName(quote)
  const destination = folder ?? normalizeProjectName(quote.title)
  const Icon = folder ? FolderClosed : FileText
  const subtitle = folder
    ? "견적 " + formatNumber(batch.quotes.length) + "건"
    : [
        [
          item.preview?.copiedTitle !== undefined && "복제본",
          quote.clientName,
          quote.documentNumber,
          !child && quote.alias && quote.title,
        ]
          .filter(Boolean)
          .join(" · "),
        formatDate(quote.issueDate, "yyyy. MM. dd.") +
          " · " +
          formatCurrency(quote.total),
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
          {subtitle}
        </span>
      </span>
    </>
  )
  return (
    <TableRow className="@max-4xl:grid @max-4xl:grid-cols-[minmax(0,1fr)_auto] @max-4xl:items-center @max-4xl:gap-y-2 @max-4xl:p-4 @max-4xl:[&_td]:p-0">
      <TableCell className="py-4 pl-5 whitespace-normal @max-4xl:col-span-2 @max-4xl:row-start-1 @max-4xl:pb-1!">
        {folder && batch.quotes.length ? (
          <Link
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
      </TableCell>
      <TableCell className="text-muted-foreground @max-4xl:sr-only">
        {folder ? "폴더" : "견적서"}
      </TableCell>
      <TableCell className="wrap-anywhere whitespace-normal @max-4xl:col-start-1 @max-4xl:row-start-2 @max-4xl:text-[13px] @max-4xl:text-muted-foreground">
        <span className="mr-2 @4xl:sr-only">삭제한 사람</span>
        {actor}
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
          quoteId={child?.row.id}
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
