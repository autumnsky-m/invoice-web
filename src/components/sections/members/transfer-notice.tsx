import { ArrowRightLeft } from "lucide-react"
import type { Ref } from "react"

import { useMemberPreview } from "@/components/providers/member-preview-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatKoreaDateTime } from "@/lib/format"
import { getActorName } from "@/lib/members"
import type { OwnershipTransfer, RoleCommand } from "@/lib/ownership"
import { cn } from "@/lib/utils"

const states = {
  pending: ["수락 대기", "bg-accent text-accent-foreground"],
  accepted: ["이관 완료", "bg-success text-success-foreground"],
  rejected: ["거절됨", "bg-muted text-muted-foreground"],
  cancelled: ["취소됨", "bg-muted text-muted-foreground"],
  expired: ["기간 만료", "bg-warning text-warning-foreground"],
} satisfies Record<OwnershipTransfer["status"], [string, string]>

export function TransferNotice({
  ref,
  onAction,
}: {
  ref: Ref<HTMLElement>
  onAction: (command: RoleCommand, trigger: HTMLElement) => void
}) {
  const { viewer, members, transfer } = useMemberPreview()
  if (!transfer) return null
  const { id, fromId, toId, requestedAt, expiresAt, status } = transfer
  const sender = viewer.id === fromId
  if (!sender && viewer.id !== toId) return null

  const partnerId = sender ? toId : fromId
  const partner = members.find((member) => member.id === partnerId)
  const pending = status === "pending"
  const [label, color] = states[status]
  const expires = pending || status === "expired"
  const endTime = transfer.resolvedAt ?? expiresAt

  return (
    <section
      ref={ref}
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
              ? getActorName(members, partnerId)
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
              onClick={(event) =>
                onAction(
                  { action: "cancel", transferId: id },
                  event.currentTarget
                )
              }
            >
              요청 취소
            </Button>
          ) : (
            <>
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={(event) =>
                  onAction(
                    { action: "reject", transferId: id },
                    event.currentTarget
                  )
                }
              >
                거절
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={(event) =>
                  onAction(
                    { action: "accept", transferId: id },
                    event.currentTarget
                  )
                }
              >
                수락
              </Button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
