import {
  ChevronRight,
  KeyRound,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"
import { useBoolean } from "usehooks-ts"

import { GoogleMark } from "@/components/common/google-mark"
import { MemberAvatar } from "@/components/common/member-avatar"
import { useMemberPreview } from "@/components/providers/member-preview-provider"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  actionLabels,
  availableActions,
  canVerify,
  roleLabels,
  type WithdrawalMethod,
} from "@/lib/members"
import type { OwnershipTransfer, RoleCommand } from "@/lib/ownership"

const actions = {
  promote: {
    label: actionLabels.promote,
    title: "관리자로 지정할까요?",
    description:
      "이 회원은 대표 관리자 이관 요청을 받을 수 있습니다. 회원 관리와 관리자 센터 접근은 대표 관리자만 가능합니다.",
    success: "관리자로 지정했습니다.",
  },
  demote: {
    label: actionLabels.demote,
    title: "관리자 권한을 해제할까요?",
    description:
      "일반 회원으로 변경되어 대표 관리자 이관을 받을 수 없습니다. 기존 견적 업무는 계속할 수 있습니다.",
    success: "관리자 권한을 해제했습니다.",
  },
  requestTransfer: {
    label: "이관 요청",
    title: "대표 관리자 이관을 요청할까요?",
    description:
      "상대방이 7일 안에 수락해야 이관됩니다. 수락 전까지 대표 관리자 권한을 유지하며, 이관 후에는 관리자로 남아 관리자 센터에 접근할 수 없습니다.",
    success: "대표 관리자 이관을 요청했습니다.",
  },
  accept: {
    label: "이관 수락",
    title: "대표 관리자 이관을 수락할까요?",
    description:
      "수락하면 회원과 권한 관리를 맡게 됩니다. 기존 대표 관리자는 관리자 센터에 더 이상 접근할 수 없습니다.",
    success: "대표 관리자 이관을 완료했습니다.",
  },
  reject: {
    label: "요청 거절",
    title: "대표 관리자 이관 요청을 거절할까요?",
    description:
      "이관 요청이 종료됩니다. 두 사람의 현재 권한은 그대로 유지됩니다.",
    success: "이관 요청을 거절했습니다.",
  },
  cancel: {
    label: "요청 취소",
    title: "대표 관리자 이관 요청을 취소할까요?",
    description:
      "상대방이 이 요청을 수락할 수 없게 됩니다. 대표 관리자 권한은 계속 유지됩니다.",
    success: "이관 요청을 취소했습니다.",
  },
}

function targetId(
  command: RoleCommand,
  transfer: OwnershipTransfer | null,
  viewerId: string
) {
  if ("memberId" in command) return command.memberId
  if (transfer?.id !== command.transferId || transfer.status !== "pending")
    return null
  if (command.action === "cancel")
    return transfer.fromId === viewerId ? transfer.toId : null
  return transfer.toId === viewerId ? transfer.fromId : null
}

export function RoleDialog({
  command,
  onClose,
  returnFocus,
}: {
  command: RoleCommand
  onClose: (changed?: boolean) => void
  returnFocus: () => HTMLElement | null
}) {
  const { viewer, members, transfer, changeRole } = useMemberPreview()
  const heading = useRef<HTMLHeadingElement>(null)
  const [method, setMethod] = useState<WithdrawalMethod | null>(null)
  const failed = useBoolean()
  const [submitting, setSubmitting] = useState(false)
  const { action } = command
  const copy = actions[action]
  const id = targetId(command, transfer, viewer.id)
  const member = members.find((item) => item.id === id)
  const pending = transfer?.status === "pending"
  const expired =
    "transferId" in command &&
    transfer?.id === command.transferId &&
    transfer.status === "expired"
  const verify = action !== "reject" && action !== "cancel"
  const chooseMethod = verify && !method
  const receiving = action === "accept" || action === "reject"
  const unavailable =
    failed.value ||
    (receiving
      ? !pending ||
        transfer.toId !== viewer.id ||
        transfer.id !== command.transferId ||
        viewer.role !== "admin"
      : !member) ||
    ("memberId" in command &&
      (!member ||
        !availableActions(member, viewer, pending).includes(command.action))) ||
    (verify && !viewer.hasPassword && !viewer.googleEmail) ||
    (method && !canVerify(viewer, method))

  function selectMethod(next: WithdrawalMethod | null) {
    setMethod(next)
    heading.current?.focus()
  }

  async function confirm() {
    if (unavailable || chooseMethod || submitting) return
    setSubmitting(true)
    const success = await changeRole(command, method).catch(() => false)
    setSubmitting(false)
    if (!success) {
      failed.setTrue()
      heading.current?.focus()
      return
    }
    toast.success(copy.success, {
      description: receiving
        ? "로컬 개발 환경의 이관 예시에만 반영됩니다."
        : "이 탭의 미리보기에만 반영됩니다.",
      duration: 2000,
    })
    onClose(true)
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !submitting) onClose()
      }}
    >
      <DialogContent
        initialFocus={heading}
        finalFocus={returnFocus}
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] grid-cols-1 gap-4 overflow-y-auto rounded-2xl p-5 sm:max-w-[440px] sm:p-6"
      >
        <DialogHeader>
          {verify && !unavailable && (
            <p className="text-xs font-semibold text-primary">
              {chooseMethod ? "1 / 2 · 본인 확인" : "2 / 2 · 최종 확인"}
            </p>
          )}
          <DialogTitle
            ref={heading}
            tabIndex={-1}
            aria-live="polite"
            className="text-xl leading-7 font-bold tracking-tight break-keep outline-none"
          >
            {unavailable
              ? expired
                ? "이관 요청이 만료되었습니다"
                : "처리할 수 없습니다"
              : copy.title}
          </DialogTitle>
          <DialogDescription className="leading-6 break-keep">
            {unavailable
              ? "변경 사항이 적용되지 않았습니다. 현재 권한과 이관 요청 상태를 확인해 주세요."
              : copy.description}
          </DialogDescription>
        </DialogHeader>
        {!unavailable && (
          <>
            {member && (
              <div className="flex items-center gap-3 rounded-xl bg-muted/70 p-3">
                <MemberAvatar
                  name={member.name}
                  photo={member.photo}
                  className="size-10"
                />
                <div className="min-w-0 space-y-0.5 wrap-anywhere">
                  <p className="font-semibold">
                    {member.name}
                    <span className="ml-2 text-xs font-medium text-muted-foreground">
                      {roleLabels[member.role]}
                    </span>
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    {member.email}
                  </p>
                </div>
              </div>
            )}
            {member &&
              action === "demote" &&
              pending &&
              transfer.toId === member.id && (
                <p className="flex items-start gap-2 rounded-xl bg-warning p-3 text-sm leading-5 break-keep text-warning-foreground">
                  <TriangleAlert
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0"
                  />
                  이 회원에게 보낸 대표 관리자 이관 요청도 자동으로 취소됩니다.
                </p>
              )}
            {chooseMethod && (
              <div className="grid min-w-0 gap-2">
                <p className="font-medium break-keep">
                  내 계정의 로그인 수단을 선택해 주세요.
                </p>
                {(["password", "google"] as const).map((option) => {
                  if (!canVerify(viewer, option)) return null
                  const password = option === "password"
                  return (
                    <Button
                      key={option}
                      type="button"
                      variant="outline"
                      className="h-auto min-h-16 w-full min-w-0 justify-start gap-3 rounded-xl p-3 text-left"
                      onClick={() => selectMethod(option)}
                    >
                      {password ? (
                        <KeyRound
                          aria-hidden
                          className="size-5 text-muted-foreground"
                        />
                      ) : (
                        <GoogleMark />
                      )}
                      <span className="min-w-0">
                        {password ? "비밀번호로 확인" : "Google로 확인"}
                        <span className="block truncate text-xs font-normal text-muted-foreground">
                          {password ? viewer.email : viewer.googleEmail}
                        </span>
                      </span>
                      <ChevronRight
                        aria-hidden
                        className="ml-auto text-muted-foreground"
                      />
                    </Button>
                  )
                })}
              </div>
            )}
            {method && (
              <p className="flex flex-wrap items-center gap-2 rounded-xl bg-accent/60 p-3 text-sm font-medium">
                <ShieldCheck aria-hidden className="size-5 text-primary" />
                {method === "google" ? "Google" : "비밀번호"} 본인 확인 예시
                {viewer.hasPassword && viewer.googleEmail && (
                  <Button
                    type="button"
                    size="sm"
                    variant="link"
                    className="ml-auto px-0"
                    onClick={() => selectMethod(null)}
                  >
                    수단 변경
                  </Button>
                )}
              </p>
            )}
            <p className="text-[13px] leading-5 break-keep text-muted-foreground">
              {verify
                ? "미리보기에서는 실제 본인 인증이나 계정 권한 변경이 이루어지지 않습니다."
                : "이 탭의 미리보기에만 반영됩니다."}
            </p>
          </>
        )}
        <DialogFooter className="mx-0 mb-0 flex-row flex-wrap justify-end bg-transparent p-0 pt-4">
          <DialogClose
            render={
              <Button
                type="button"
                size="lg"
                variant="outline"
                disabled={submitting}
              />
            }
          >
            {unavailable ? "닫기" : action === "cancel" ? "돌아가기" : "취소"}
          </DialogClose>
          {!unavailable && !chooseMethod && (
            <Button
              type="button"
              size="lg"
              variant={
                action === "demote" || action === "reject"
                  ? "destructive"
                  : "default"
              }
              disabled={submitting}
              onClick={confirm}
            >
              {submitting ? "처리 중…" : copy.label}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
