import { useEffect, useRef, useState } from "react"
import { useEventCallback, useInterval } from "usehooks-ts"

import {
  quoteLiveSchema,
  type QuoteLive,
  type QuoteViewer,
} from "@/lib/quote/presence"

const interval = 10_000

/** 함께 보는 회원과 다른 화면의 변경을 주기적으로 확인합니다. */
export function useQuotePresence(
  id: string,
  onLive: (live: QuoteLive) => void
) {
  const [viewers, setViewers] = useState<QuoteViewer[]>([])
  const [tab] = useState(() => crypto.randomUUID())
  const sequence = useRef(0)
  const handle = useEventCallback(onLive)

  function send(body: { tab: string; leave?: true }) {
    return fetch(`/quotes/${id}/presence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      // 화면을 닫는 중에도 나갔다는 알림은 전달합니다.
      keepalive: body.leave,
    })
  }

  const refresh = useEventCallback(async () => {
    const turn = ++sequence.current
    const live = await send({ tab })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => quoteLiveSchema.safeParse(data).data ?? null)
      .catch(() => null)
    // 늦게 도착한 이전 응답으로 화면을 되돌리지 않습니다.
    if (turn === sequence.current) {
      setViewers(live?.state === "active" ? live.viewers : [])
      if (live) handle(live)
    }
    return live
  })

  const leave = useEventCallback(() => {
    // 화면을 떠난 뒤 도착한 응답으로 다른 화면에 알림을 띄우지 않습니다.
    sequence.current++
    void send({ tab, leave: true }).catch(() => {})
  })

  useInterval(() => void refresh(), interval)

  useEffect(() => {
    void refresh()
    function onVisibilityChange() {
      if (document.visibilityState === "visible") void refresh()
    }
    document.addEventListener("visibilitychange", onVisibilityChange)
    window.addEventListener("pagehide", leave)
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange)
      window.removeEventListener("pagehide", leave)
      leave()
    }
  }, [refresh, leave])

  return { viewers, refresh }
}
