import { useTransition } from "react"
import { toast } from "sonner"

import { useNotifications } from "@/components/providers/notification-provider"
import { actionFallback } from "@/lib/action-fallback"
import { saveMessages } from "@/lib/leave/labels"
import type { LeaveSaveResult } from "@/lib/leave/rpc"

const failed = { ok: false, reason: "failed" } as const

/** 저장 중 표시와 결과 알림 */
export function useLeaveSave() {
  const notifications = useNotifications()
  const [busy, start] = useTransition()
  function run(
    action: () => Promise<LeaveSaveResult>,
    message: string,
    done?: () => void
  ) {
    start(async () => {
      const result = await action().catch(actionFallback(failed))
      if (result.ok) {
        notifications?.refresh()
        toast.success(message)
        done?.()
      } else toast.error(saveMessages[result.reason])
    })
  }
  return [busy, run] as const
}
