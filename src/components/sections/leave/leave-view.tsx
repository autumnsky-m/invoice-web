"use client"

import { Building2, Plus, RefreshCw } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useOnline } from "@/hooks/use-online"
import { useRefreshOnReturn } from "@/hooks/use-refresh-on-return"
import type { LeaveData } from "@/lib/leave/rpc"
import { cn } from "@/lib/utils"

import { MyLeaveTab } from "./my-leave-tab"
import { RequestDialog } from "./request-dialog"
import { TeamTab } from "./team-tab"

export type LeaveTab = "me" | "team" | "approve"
export type ManageTab = { count: number; content: React.ReactNode }

const tabClass = "h-9 cursor-pointer gap-1.5 px-4"

export function LeaveView({
  month,
  today,
  data,
  manage,
  notice,
  initialTab,
}: {
  month: string
  today: string
  data: LeaveData
  manage?: ManageTab | null
  /** 지금 내용을 새로 읽지 못할 때의 안내 */
  notice: React.ReactNode
  initialTab: LeaveTab
}) {
  const router = useRouter()
  const [syncing, startSync] = useTransition()
  const [picked, setPicked] = useState(initialTab)
  const [requesting, setRequesting] = useState(false)
  const online = useOnline()
  // 입력 창이 열려 있으면 다시 읽지 않습니다.
  useRefreshOnReturn(requesting ? null : 15_000)
  const tab = picked === "approve" && !manage ? "me" : picked
  const warning = online
    ? notice
    : "인터넷 연결이 끊겼습니다. 아래는 마지막으로 확인한 내용입니다."

  const status = (
    <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      <Building2 aria-hidden className="size-3.5 shrink-0" />
      <span className="truncate font-medium" title={data.space}>
        {data.space}
      </span>
      <span className="shrink-0 tabular-nums">
        · 마지막 확인 {data.checkedAt}
      </span>
    </span>
  )

  return (
    <>
      <OperatorPageHeader
        title="연차"
        className="min-w-0 flex-1 flex-row items-center justify-between gap-2 sm:items-center"
        actions={
          <>
            <div className="mr-2 hidden max-w-68 min-w-0 lg:flex">{status}</div>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="px-3"
              disabled={syncing || !online}
              onClick={() => startSync(() => router.refresh())}
            >
              <RefreshCw
                aria-hidden
                className={cn(syncing && "animate-spin")}
              />
              <span className="sr-only sm:not-sr-only">동기화</span>
            </Button>
            <Button
              type="button"
              size="lg"
              className="font-semibold"
              onClick={() => setRequesting(true)}
            >
              <Plus aria-hidden className="size-[18px]" />
              휴가 신청
            </Button>
          </>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3 rounded-b-2xl bg-background/70 p-4 lg:gap-4 lg:p-6">
        {warning && (
          <div
            role="status"
            className="rounded-xl bg-warning px-4 py-3 text-[13px] break-keep text-warning-foreground"
          >
            {warning}
          </div>
        )}
        <Tabs
          value={tab}
          onValueChange={(next) => setPicked(next as LeaveTab)}
          className="gap-4"
        >
          <TabsList className="p-1 group-data-horizontal/tabs:h-11">
            <TabsTrigger value="me" className={tabClass}>
              내 연차
            </TabsTrigger>
            <TabsTrigger value="team" className={tabClass}>
              팀 휴가
            </TabsTrigger>
            {manage && (
              <TabsTrigger value="approve" className={tabClass}>
                직원 연차
                {manage.count > 0 && (
                  <Badge className="min-w-5 bg-destructive px-1.5 text-white tabular-nums">
                    <span className="sr-only">승인 대기 </span>
                    {manage.count}
                  </Badge>
                )}
              </TabsTrigger>
            )}
          </TabsList>
          <TabsContent value="me">
            <MyLeaveTab mine={data.mine} today={today} />
          </TabsContent>
          <TabsContent value="team">
            <TeamTab month={month} leaves={data.team} canCancel={!!manage} />
          </TabsContent>
          {manage && (
            <TabsContent value="approve">{manage.content}</TabsContent>
          )}
        </Tabs>
        <div className="flex justify-end lg:hidden">{status}</div>
      </div>
      {requesting && (
        <RequestDialog
          settings={data.mine.settings}
          today={today}
          onClose={() => setRequesting(false)}
        />
      )}
    </>
  )
}
