"use client"

import { usePathname } from "next/navigation"
import { createContext, useContext, useEffect, useRef, useState } from "react"
import { useEventCallback, useEventListener, useInterval } from "usehooks-ts"
import { toast } from "sonner"

import { actionFallback } from "@/lib/action-fallback"
import { unreadCount, type NotificationResult } from "@/lib/home/notifications"
import { seeNotifications } from "@/lib/home-store/actions"

const Notifications = createContext<{
  result: NotificationResult | null
  refresh: () => void
  markSeen: () => void
  clear: () => void
} | null>(null)

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [result, setResult] = useState<NotificationResult | null>(null)
  const reading = useRef<AbortController | null>(null)
  const refresh = useEventCallback(async () => {
    if (document.visibilityState !== "visible") return
    reading.current?.abort()
    const controller = new AbortController()
    reading.current = controller
    try {
      const response = await fetch("/api/notifications", {
        cache: "no-store",
        signal: controller.signal,
      })
      if (!response.ok) throw new Error()
      const next: NotificationResult = await response.json()
      if (!controller.signal.aborted) setResult(next)
    } catch {
      if (!controller.signal.aborted)
        setResult({ ok: false, disconnected: false })
    }
  })
  useEffect(() => {
    void refresh()
    return () => reading.current?.abort()
  }, [pathname, refresh])
  useInterval(refresh, 15_000)
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [refresh])
  useEventListener("focus", refresh)
  useEventListener("online", refresh)

  function clear() {
    reading.current?.abort()
    setResult({ ok: false, disconnected: true })
  }

  async function markSeen() {
    if (!result?.ok || !unreadCount(result.feed.items)) {
      void refresh()
      return
    }
    const { memberId, checkedAt } = result.feed
    // 화면에 도착한 시점까지만 확인한다. 처리 중에 들어온 알림은 다음 조회에서 남는다.
    const ok = await seeNotifications({ memberId, checkedAt }).catch(
      actionFallback(false)
    )
    if (!ok) toast.error("알림 확인 상태를 저장하지 못했습니다.")
    void refresh()
  }
  return (
    <Notifications.Provider value={{ result, refresh, markSeen, clear }}>
      {children}
    </Notifications.Provider>
  )
}

export function useNotifications() {
  return useContext(Notifications)
}
