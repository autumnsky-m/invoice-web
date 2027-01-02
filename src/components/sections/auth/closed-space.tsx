"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"

import { finishLogout } from "@/components/sections/auth/logout"
import { Button } from "@/components/ui/button"
import { actionFallback } from "@/lib/action-fallback"
import { leaveClosedSpace } from "@/lib/auth/lifecycle"
import { restoreSpace } from "@/lib/auth/workspace-actions"

// 대표는 삭제를 취소하고, 구성원은 기다리지 않고 탈퇴할 수 있습니다.
export function ClosedSpaceActions({ owner }: { owner: boolean }) {
  const [busy, start] = useTransition()
  const [confirm, setConfirm] = useState(false)
  if (owner)
    return (
      <Button
        size="lg"
        disabled={busy}
        onClick={() =>
          start(async () => {
            const done = await restoreSpace().catch(actionFallback(false))
            if (done === false)
              toast.error("취소하지 못했습니다. 새로고침해 주세요.")
          })
        }
      >
        {busy ? "취소하는 중…" : "삭제 취소"}
      </Button>
    )
  return (
    <Button
      size="lg"
      variant={confirm ? "destructive" : "outline"}
      disabled={busy}
      onClick={() => {
        if (!confirm) return setConfirm(true)
        start(async () => {
          const result = await leaveClosedSpace().catch(actionFallback(null))
          if (result) return finishLogout(result)
          toast.error("탈퇴하지 못했습니다. 새로고침해 주세요.")
        })
      }}
    >
      {busy
        ? "처리 중…"
        : confirm
          ? "한 번 더 누르면 탈퇴합니다"
          : "지금 탈퇴하고 다시 시작"}
    </Button>
  )
}
