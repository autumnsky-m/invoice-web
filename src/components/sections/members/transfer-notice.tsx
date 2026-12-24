import { ArrowRightLeft } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import type { AccountState } from "@/lib/auth/account"
import { RoleDialog, type Decision } from "./role-dialog"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatKoreaDateTime } from "@/lib/format"

import type { OwnershipTransfer } from "@/lib/ownership"
import { cn } from "@/lib/utils"

const states = {
  pending: ["수락 대기", "bg-accent text-accent-foreground"],
  accepted: ["이관 완료", "bg-success text-success-foreground"],
  rejected: ["거절됨", "bg-muted text-muted-foreground"],
  cancelled: ["취소됨", "bg-muted text-muted-foreground"],
  expired: ["기간 만료", "bg-warning text-warning-foreground"],
} satisfies Record<OwnershipTransfer["status"], [string, string]>

export function TransferNotice({
  transfer,
  verified,
  rechecked,
  partner,
}: {
  transfer: NonNullable<AccountState["transfer"]>
  verified: boolean
  rechecked: boolean
  partner?: { name: string; email: string }
}) {
  const [action, setAction] = useState<Decision | null>(null)
  const { id, sender, requestedAt, expiresAt, status } = transfer
  const pending = status === "pending"
  const [label, color] = states[status]
  const expires = pending || status === "expired"
  const endTime = transfer.resolvedAt ?? expiresAt
  const router = useRouter()
  useEffect(() => {
    if (!pending || sender) return
    const timer = setTimeout(
      () => router.refresh(),
      Math.max(1000, Date.parse(expiresAt) - Date.now() + 50)
    )
    return () => clearTimeout(timer)
  }, [pending, sender, expiresAt, router])

  return (
    <section
      tabIndex={-1}
      aria-label="대표 관리자 이관"
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border bg-card px-4 outline-none focus-visible:ring-2 focus-visible:ring-ring",
        pending ? "border-primary/30 py-4 shadow-xs sm:px-5" : "py-2.5"
      )}
    >
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5",
          pending && "basis-96"
        )}
      >
        <div className="flex flex-wrap items-center gap-2">
          <ArrowRightLeft aria-hidden className="size-4 text-primary" />
          <h2
            className={cn("font-semibold", pending ? "text-base" : "text-sm")}
          >
            대표 관리자 이관
          </h2>
          <Badge
            role="status"
            variant="secondary"
            className={cn("h-6 rounded-md", color)}
          >
            {label}
          </Badge>
        </div>
        <p className="min-w-0 text-sm wrap-anywhere">
          <span className="mr-2 text-muted-foreground">
            {sender ? "받는 사람" : "보낸 사람"}
          </span>
          <span className="font-semibold">
            {sender
              ? (partner?.name ?? "삭제된 회원")
              : status === "accepted"
                ? "이전 대표 관리자"
                : "대표 관리자"}
          </span>
          {pending && partner?.email && (
            <span className="ml-2 text-[13px] text-muted-foreground">
              {partner.email}
            </span>
          )}
        </p>
        <dl
          className={cn(
            "flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground tabular-nums",
            pending && "basis-full"
          )}
        >
          <div className="flex flex-wrap gap-x-1.5">
            <dt>요청일</dt>
            <dd>
              <time dateTime={requestedAt}>
                {formatKoreaDateTime(requestedAt)}
              </time>
            </dd>
          </div>
          <div className="flex flex-wrap gap-x-1.5">
            <dt>{expires ? "만료일시" : "처리일시"}</dt>
            <dd className={cn(pending && "font-medium text-foreground")}>
              <time dateTime={endTime}>{formatKoreaDateTime(endTime)}</time>
            </dd>
          </div>
        </dl>
      </div>
      {pending && (
        <div className="flex flex-wrap gap-2">
          {sender ? (
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={() => setAction("cancel")}
            >
              요청 취소
            </Button>
          ) : (
            <>
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={() => setAction("decline")}
              >
                거절
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={() => setAction("accept")}
              >
                수락
              </Button>
            </>
          )}
        </div>
      )}
      {action && (
        <RoleDialog
          id={id}
          action={action}
          verified={verified}
          rechecked={rechecked}
          onClose={() => setAction(null)}
        />
      )}
    </section>
  )
}
