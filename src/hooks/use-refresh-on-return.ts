import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { useEventCallback, useInterval } from "usehooks-ts"

/** 다른 팀원의 변경이 보이도록 화면에 돌아올 때와 보는 동안 다시 읽습니다. */
export function useRefreshOnReturn(interval: number | null = 60_000) {
  const router = useRouter()
  const refresh = useEventCallback(() => {
    // null이면 잠시 멈춥니다.
    // 연결이 끊긴 채 다시 읽으면 보던 화면이 오류 화면으로 바뀔 수 있습니다.
    if (
      interval !== null &&
      document.visibilityState === "visible" &&
      navigator.onLine
    )
      router.refresh()
  })

  useInterval(refresh, interval)
  useEffect(() => {
    document.addEventListener("visibilitychange", refresh)
    return () => document.removeEventListener("visibilitychange", refresh)
  }, [refresh])
}
