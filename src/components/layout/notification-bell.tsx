"use client"

import {
  Bell,
  CalendarClock,
  Check,
  ChevronRight,
  ClipboardClock,
  ExternalLink,
  X,
} from "lucide-react"
import type { Route } from "next"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { useNotifications } from "@/components/providers/notification-provider"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { guardNavigation } from "@/hooks/use-unsaved-guard"
import { formatKoreaDateTime } from "@/lib/format"
import { unreadCount, type NotificationItem } from "@/lib/home/notifications"
import { leavePeriodLabel } from "@/lib/leave/labels"
import { cn } from "@/lib/utils"

const labels = {
  request: ["연차 승인 요청", ClipboardClock, "bg-accent text-primary"],
  confirmed: ["연차 승인", Check, "bg-success text-success-foreground"],
  rejected: ["연차 반려", X, "bg-warning text-warning-foreground"],
  event: ["내일 행사", CalendarClock, "bg-accent text-primary"],
} as const

function NotificationRow({
  item,
  approvalUrl,
  close,
}: {
  item: NotificationItem
  approvalUrl: string | null
  close: () => void
}) {
  const [label, Icon, tone] = labels[item.kind]
  const pathname = usePathname()
  const request = item.kind === "request"
  const external = request && approvalUrl?.startsWith("http")
  const details =
    item.kind === "event"
      ? [item.startsAt ?? "종일", item.title].join(" · ")
      : [item.title, leavePeriodLabel(item)].filter(Boolean).join(" · ")
  const className =
    "flex w-full min-w-0 items-center gap-3 rounded-xl border bg-card p-3 shadow-xs transition-colors hover:border-primary/25 hover:bg-accent/40 focus-visible:outline-ring"
  const content = (
    <>
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl",
          tone
        )}
      >
        <Icon aria-hidden className="size-[18px]" />
      </span>
      <span className="grid min-w-0 flex-1 gap-1">
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="font-semibold">{label}</span>
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">
            {formatKoreaDateTime(item.at).slice(6)}
          </span>
        </span>
        <span className="text-[13px] wrap-anywhere text-muted-foreground">
          {details}
        </span>
        {request && (
          <span className="text-xs font-medium text-primary">
            {approvalUrl
              ? "직원 연차 확인"
              : "웹 연차의 직원 연차 탭에서 확인하세요."}
          </span>
        )}
      </span>
      {external ? (
        <ExternalLink aria-hidden className="size-4 text-muted-foreground" />
      ) : (
        <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
      )}
    </>
  )
  if (request && !approvalUrl) return <li className={className}>{content}</li>
  const href: Route = request
    ? "/leave?tab=approve"
    : item.kind === "event"
      ? (`/schedule?month=${item.startsOn.slice(0, 7)}&day=${item.startsOn}` as Route)
      : "/leave"
  // 같은 화면 안의 다른 탭·날짜로 이동할 때는 기존 선택을 초기화한다.
  const samePage = pathname === href.split("?")[0]
  return (
    <li>
      {external && approvalUrl ? (
        <a
          href={approvalUrl}
          target="_blank"
          rel="noreferrer"
          onClick={close}
          className={className}
        >
          {content}
        </a>
      ) : samePage ? (
        <a href={href} className={className}>
          {content}
        </a>
      ) : (
        <Link
          className={className}
          prefetch={false}
          onNavigate={guardNavigation}
          onClick={close}
          href={href}
        >
          {content}
        </Link>
      )}
    </li>
  )
}

export function NotificationBell() {
  const notifications = useNotifications()
  const [open, setOpen] = useState(false)
  if (!notifications) return null
  const { result, markSeen, refresh } = notifications
  const feed = result?.ok ? result.feed : null
  const count = feed ? unreadCount(feed.items) : 0
  const close = () => setOpen(false)
  return (
    <Popover
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        if (value) markSeen()
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            aria-label="알림"
            aria-description={count ? "새 알림 " + count + "건" : undefined}
            className="relative shrink-0 rounded-full text-muted-foreground hover:bg-accent hover:text-primary"
          />
        }
      >
        <Bell className="size-5" aria-hidden />
        {count > 0 && (
          <span className="absolute top-0 -right-0.5 min-w-[17px] rounded-full bg-destructive px-1 text-center text-[11px] leading-[17px] font-semibold text-white ring-2 ring-card">
            <span className="sr-only">새 알림 </span>
            {count > 99 ? "99+" : count}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={10}
        className="w-[min(24rem,calc(100vw-1.5rem))] gap-3 rounded-2xl bg-background p-3 shadow-xl"
      >
        <div className="flex items-center gap-2 pl-1.5">
          <PopoverTitle className="text-base font-bold">알림</PopoverTitle>
          {count > 0 && (
            <button
              type="button"
              className="ml-auto text-xs font-medium text-primary"
              onClick={markSeen}
            >
              모두 읽음
            </button>
          )}
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="알림 닫기"
            onClick={close}
            className={cn("rounded-full", !count && "ml-auto")}
          >
            <X aria-hidden />
          </Button>
        </div>
        {feed?.items.length ? (
          <ul className="grid max-h-[min(64dvh,30rem)] gap-2 overflow-y-auto overscroll-contain p-0.5">
            {feed.items.map((item) => (
              <NotificationRow
                key={item.kind + item.id}
                item={item}
                approvalUrl={feed.approvalUrl}
                close={close}
              />
            ))}
          </ul>
        ) : (
          <div
            role="status"
            className="grid justify-items-center gap-3 rounded-xl border bg-card px-3 py-8 text-center text-sm text-muted-foreground"
          >
            <Bell aria-hidden className="size-6 text-primary" />
            {!result
              ? "알림을 확인하고 있습니다."
              : result.ok
                ? "새로운 알림이 없습니다."
                : result.disconnected
                  ? "웹에 연결하면 알림을 받을 수 있습니다."
                  : "알림을 불러오지 못했습니다."}
            {result && !result.ok && (
              <Button variant="outline" size="sm" onClick={refresh}>
                다시 확인
              </Button>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

export function PendingLeaveBadge() {
  const result = useNotifications()?.result
  if (!result?.ok || !result.feed.pending) return null
  return (
    <span className="ml-auto min-w-5 rounded-full bg-destructive px-1.5 text-center text-xs leading-5 font-semibold text-white tabular-nums group-data-[collapsible=icon]:absolute group-data-[collapsible=icon]:top-0 group-data-[collapsible=icon]:right-0">
      <span className="sr-only">승인 대기 </span>
      {result.feed.pending}
    </span>
  )
}
