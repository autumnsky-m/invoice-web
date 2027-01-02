"use client"

import { Link2 } from "lucide-react"
import { useTransition } from "react"
import { toast } from "sonner"
import { useIsClient } from "usehooks-ts"

import { CopyButton } from "@/components/common/copy-button"
import { Button } from "@/components/ui/button"
import { actionFallback } from "@/lib/action-fallback"
import { createInvite, revokeInvite } from "@/lib/auth/workspace-actions"
import { formatKoreaDateTime } from "@/lib/format"

export function InviteSection({
  invite,
}: {
  invite: { token: string; expiresAt: string } | null
}) {
  const [busy, start] = useTransition()
  const isClient = useIsClient()
  const url =
    invite && isClient
      ? new URL(`/invite/${invite.token}`, window.location.origin).href
      : ""
  function run(action: () => Promise<boolean>, message: string) {
    start(async () => {
      if (await action().catch(actionFallback(false))) toast.success(message)
      else toast.error("처리하지 못했습니다. 잠시 후 다시 시도해 주세요.")
    })
  }
  return (
    <section className="grid gap-3 rounded-2xl border bg-card p-5 shadow-xs sm:px-6">
      <div>
        <h2 className="flex items-center gap-2 font-semibold">
          <Link2 aria-hidden className="size-5 text-primary" />
          팀원 초대
        </h2>
        <p className="mt-1.5 text-sm leading-6 break-keep text-muted-foreground">
          링크를 받은 사람이 신청하면 아래 목록에서 승인해야 들어옵니다. 링크는
          7일 동안 여러 명이 쓸 수 있습니다.
        </p>
      </div>
      {invite && (
        <>
          <div className="flex items-center gap-2 rounded-[10px] border py-1 pr-1 pl-3">
            <span className="min-w-0 flex-1 text-[13px] wrap-anywhere select-all">
              {url}
            </span>
            <CopyButton value={url} label="초대 링크 복사" />
          </div>
          <p className="text-xs text-muted-foreground">
            {formatKoreaDateTime(invite.expiresAt)}까지 사용할 수 있습니다.
          </p>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant={invite ? "outline" : "default"}
          disabled={busy}
          onClick={() =>
            run(
              createInvite,
              invite
                ? "새 링크를 만들었습니다. 이전 링크는 꺼졌습니다."
                : "초대 링크를 만들었습니다."
            )
          }
        >
          {invite ? "새 링크 만들기" : "초대 링크 만들기"}
        </Button>
        {invite && (
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => run(revokeInvite, "초대 링크를 껐습니다.")}
          >
            링크 끄기
          </Button>
        )}
      </div>
    </section>
  )
}
