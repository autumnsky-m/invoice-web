"use client"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"
import { GoogleMark } from "@/components/common/google-mark"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { actionFallback } from "@/lib/action-fallback"
import { recheckGoogle } from "@/lib/auth/actions"
import { changeMember } from "@/lib/auth/lifecycle"
import { actionLabels, type RoleAction } from "@/lib/members"

export function RecheckNotice({ rechecked }: { rechecked: boolean }) {
  const result = useSearchParams().get("check")
  if (result !== "done" && result !== "failed") return null
  if (result === "done" && !rechecked) return null
  return result === "done" ? (
    <p
      role="status"
      className="rounded-xl bg-accent px-4 py-3 text-sm leading-6 text-accent-foreground"
    >
      본인 확인을 마쳤습니다. 10분 이내에 원하는 작업을 다시 선택해 최종 확인해
      주세요.
    </p>
  ) : (
    <p
      role="alert"
      className="rounded-xl border border-destructive/30 bg-card px-4 py-3 text-sm leading-6 text-destructive"
    >
      본인 확인을 완료하지 못했습니다. 현재 로그인한 Google 계정으로 다시 확인해
      주세요.
    </p>
  )
}

export function RecheckButton({ admin = false }: { admin?: boolean }) {
  async function recheck(form: FormData) {
    const sent = await recheckGoogle(form).then(
      () => true,
      actionFallback(false)
    )
    if (!sent)
      toast.error(
        "Google로 이동하지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요."
      )
  }

  return (
    <form action={recheck}>
      <input
        type="hidden"
        name="next"
        value={admin ? "/admin/roles" : "/account/settings"}
      />
      <Button variant="outline" type="submit" size="lg">
        <GoogleMark />
        Google로 본인 확인
      </Button>
    </form>
  )
}

const decisions = {
  promote:
    "이 회원은 대표 관리자 이관 요청을 받을 수 있습니다. 회원 관리는 계속 대표 관리자만 할 수 있습니다.",
  demote:
    "일반 회원으로 변경합니다. 진행 중인 이관 요청은 취소되고 기존 견적과 업무 권한은 유지됩니다.",
  requestTransfer:
    "상대가 7일 안에 수락하면 대표 관리자 권한이 넘어갑니다. 수락 전에는 요청을 취소할 수 있습니다.",
  cancel: "이관 요청을 취소합니다. 기존 권한은 유지됩니다.",
  decline: "이관 요청을 거절합니다. 기존 권한은 유지됩니다.",
  accept:
    "즉시 대표 관리자가 됩니다. 기존 대표는 관리자로 남고 회원 관리 권한을 잃습니다.",
}
const labels = {
  ...actionLabels,
  cancel: "요청 취소",
  decline: "거절",
  accept: "이관 수락",
}
export type Decision = RoleAction | "cancel" | "decline" | "accept"

export function RoleDialog({
  action,
  id,
  name,
  rechecked,
  verified = true,
  onClose,
}: {
  action: Decision
  id: string
  name?: string
  rechecked: boolean
  verified?: boolean
  onClose: () => void
}) {
  const [busy, start] = useTransition()
  const needsOtp = action === "accept" && !verified
  const needsCheck = action !== "cancel" && action !== "decline" && !rechecked
  function confirm() {
    start(async () => {
      const result = await changeMember(action, id, true).catch(
        actionFallback("failed" as const)
      )
      onClose()
      if (result === "ok")
        toast.success(labels[action] + " 처리가 완료되었습니다.")
      else if (result === "recheck")
        toast.error("본인 확인 시간이 만료되었습니다. 다시 확인해 주세요.")
      else if (result === "mfa")
        toast.error("Google OTP 인증을 다시 진행해 주세요.")
      else
        toast.error(
          "처리하지 못했습니다. 새로고침 후 권한과 요청 상태를 확인해 주세요."
        )
    })
  }
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
    >
      <AlertDialogContent className="rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{labels[action]}</AlertDialogTitle>
          <AlertDialogDescription className="text-left leading-6 break-keep">
            {name && (
              <span className="mb-2 block font-semibold wrap-anywhere text-foreground">
                {name}
              </span>
            )}
            {decisions[action]}
            {needsOtp ? (
              <span className="mt-3 block font-medium text-primary">
                이관을 수락하려면 먼저 Google OTP를 등록하고 인증해 주세요.
              </span>
            ) : needsCheck ? (
              <span className="mt-3 block font-medium text-primary">
                현재 로그인한 Google 계정으로 본인 확인 후 10분 이내에 다시
                선택해 주세요.
              </span>
            ) : null}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row flex-wrap justify-end">
          <AlertDialogCancel size="lg" disabled={busy}>
            닫기
          </AlertDialogCancel>
          {needsOtp ? (
            <Link
              className={buttonVariants({ size: "lg" })}
              href="/account/mfa"
            >
              Google OTP 인증
            </Link>
          ) : needsCheck ? (
            <RecheckButton admin={action !== "accept"} />
          ) : (
            <Button size="lg" onClick={confirm} disabled={busy}>
              {busy ? "처리 중…" : labels[action]}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
