import { FolderClosed, NotebookText } from "lucide-react"
import Link from "next/link"

import { Selectable } from "@/components/common/selection-bar"
import { guardNavigation } from "@/hooks/use-unsaved-guard"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { SelectionControl } from "@/hooks/use-selection"
import { minutesLabels as labels } from "@/lib/minutes/labels"
import {
  type MinutesListRow,
  meetingDay,
  meetingTime,
} from "@/lib/minutes/list"
import { cn } from "@/lib/utils"

import { MinutesRowMenu } from "./minutes-row-menu"

const colors = {
  draft: "bg-accent text-accent-foreground",
  shared: "bg-success text-success-foreground",
  expired: "bg-warning text-warning-foreground",
}

export function MinutesStatus({
  status,
}: {
  status: MinutesListRow["status"]
}) {
  return (
    <Badge className={cn("h-6 rounded-md px-2 font-semibold", colors[status])}>
      {labels.status[status]}
    </Badge>
  )
}

export function MinutesTable({
  rows,
  selection,
}: {
  rows: MinutesListRow[]
  selection: SelectionControl<MinutesListRow>
}) {
  return (
    <div className="overflow-clip rounded-2xl border bg-card shadow-xs">
      <Table aria-label="회의록 목록" className="table-fixed @max-2xl:block">
        <TableHeader className="bg-muted/80 @max-2xl:sr-only [&_th]:h-11 [&_th]:font-semibold [&_th]:text-muted-foreground">
          <TableRow>
            <TableHead className="pl-4 @4xl:pl-6">{labels.title}</TableHead>
            <TableHead className="w-[22%]">{labels.project}</TableHead>
            <TableHead className="w-32 text-center @4xl:w-44">
              {labels.meetingDate}
            </TableHead>
            <TableHead className="w-[12%] text-center">
              {labels.author}
            </TableHead>
            <TableHead className="w-24 text-center @4xl:w-28">상태</TableHead>
            <TableHead className="w-12 @4xl:w-16">
              <span className="sr-only">회의록 작업</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="@max-2xl:block">
          {rows.map((row) => (
            <TableRow
              key={row.id}
              data-state={
                selection.active && selection.isSelected(row)
                  ? "selected"
                  : undefined
              }
              className="focus-within:bg-accent/30 hover:bg-accent/30 @max-2xl:grid @max-2xl:grid-cols-[minmax(0,1fr)_auto_2rem] @max-2xl:items-center @max-2xl:gap-x-2 @max-2xl:gap-y-2 @max-2xl:p-4 @max-2xl:[&_td]:p-0 @2xl:[&_td]:h-[72px]"
            >
              <TableCell className="pl-4 whitespace-normal @max-2xl:col-span-2 @4xl:pl-6">
                <Selectable
                  selection={selection}
                  item={row}
                  name={row.title || labels.untitled}
                >
                  <Link
                    href={`/minutes/${row.id}`}
                    onNavigate={guardNavigation}
                    className="flex cursor-pointer items-center gap-3 rounded-sm text-left text-[15px] leading-6 font-semibold tracking-tight wrap-anywhere break-keep outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-accent/75 text-primary @max-4xl:hidden">
                      <NotebookText
                        aria-hidden
                        className="size-[18px] stroke-[1.7]"
                      />
                    </span>
                    <span>
                      {row.title || labels.untitled}
                      {row.isCopy && (
                        <span className="block text-xs font-normal text-muted-foreground">
                          복제본
                        </span>
                      )}
                    </span>
                  </Link>
                </Selectable>
              </TableCell>
              <TableCell className="wrap-anywhere break-keep whitespace-normal @max-2xl:col-span-3 @max-2xl:row-start-2 @max-2xl:text-[13px] @max-2xl:text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <FolderClosed
                    aria-hidden
                    className="size-3.5 shrink-0 @2xl:hidden"
                  />
                  {row.project || (
                    <span className="text-muted-foreground">
                      {labels.unfiled}
                    </span>
                  )}
                </span>
              </TableCell>
              <TableCell className="text-center whitespace-normal tabular-nums @max-2xl:col-start-1 @max-2xl:row-start-3 @max-2xl:text-left @max-2xl:text-[13px]">
                {row.meetingDate && (
                  <time dateTime={row.meetingDate}>{meetingDay(row)}</time>
                )}
                {meetingTime(row) && (
                  <span className="text-[13px] text-muted-foreground @max-2xl:ml-1.5 @2xl:block">
                    {meetingTime(row)}
                  </span>
                )}
                {!row.meetingDate && !meetingTime(row) && (
                  <span className="text-muted-foreground">일시 미정</span>
                )}
              </TableCell>
              <TableCell className="text-center wrap-anywhere whitespace-normal @max-2xl:col-start-1 @max-2xl:row-start-4 @max-2xl:text-left @max-2xl:text-[13px] @max-2xl:text-muted-foreground">
                <span className="mr-1 @2xl:hidden">작성자</span>
                {row.author || "미입력"}
              </TableCell>
              <TableCell className="text-center @max-2xl:col-span-2 @max-2xl:col-start-2 @max-2xl:row-span-2 @max-2xl:row-start-3 @max-2xl:text-right">
                <MinutesStatus status={row.status} />
              </TableCell>
              <TableCell className="text-center @max-2xl:col-start-3 @max-2xl:row-start-1 @max-2xl:-mt-2 @max-2xl:-mr-2">
                <MinutesRowMenu row={row} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
