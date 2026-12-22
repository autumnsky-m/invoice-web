"use client"

import { ArrowRight, ChevronRight, KeyRound, ShieldCheck } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { GoogleMark } from "@/components/common/google-mark"
import { useMemberPreview } from "@/components/providers/member-preview-provider"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { canWithdraw, type WithdrawalMethod } from "@/lib/members"

const steps = {
  info: [
    "탈퇴 전 확인해 주세요",
    "탈퇴하면 이 계정의 회사 견적 관리 권한이 사라집니다.",
  ],
  verify: ["본인 확인", "현재 계정의 로그인 수단으로 본인을 다시 확인합니다."],
  final: [
    "회원 탈퇴를 확정할까요?",
    "탈퇴 즉시 로그아웃됩니다. 재가입하려면 새로 가입을 신청하고 관리자 승인을 받아야 합니다.",
  ],
}

function WithdrawalDialog() {
  const { viewer, withdraw, transfer } = useMemberPreview()
  const router = useRouter()
  const [step, setStep] = useState<keyof typeof steps>("info")
  const [method, setMethod] = useState<WithdrawalMethod | null>(null)
  const [agreed, setAgreed] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const [title, description] = steps[step]

  function advance(
    next: "verify" | "final",
    selected: WithdrawalMethod | null = null
  ) {
    setStep(next)
    setMethod(selected)
    heading.current?.focus()
  }

  function finish() {
    if (step !== "final" || !method || !agreed) return
    if (!withdraw(method, agreed)) {
      toast.error(
        "탈퇴할 수 없습니다. 계정 상태와 다른 관리자 여부를 확인해 주세요."
      )
      return
    }
    toast.info("회원 탈퇴 미리보기를 마쳤습니다.", {
      description: "실제 계정과 회사 자료는 변경되지 않았습니다.",
    })
    router.replace("/login")
  }
  return (
    <DialogContent
      showCloseButton={false}
      className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto rounded-2xl p-5 sm:max-w-[430px] sm:p-6"
    >
      <DialogHeader>
        <p className="text-xs font-semibold text-primary">
          회원 탈퇴 · {step === "info" ? 1 : step === "verify" ? 2 : 3} / 3
        </p>
        <DialogTitle
          ref={heading}
          tabIndex={-1}
          aria-live="polite"
          className="text-xl leading-7 font-bold tracking-tight outline-none"
        >
          {title}
        </DialogTitle>
        <DialogDescription className="leading-6 break-keep">
          {description}
        </DialogDescription>
      </DialogHeader>
      {step === "info" && (
        <dl className="grid gap-4 rounded-xl bg-muted/70 p-4 text-sm leading-6 break-keep">
          <div>
            <dt className="font-semibold">삭제되는 정보</dt>
            <dd className="mt-1 text-muted-foreground">
              가입 이름, 표시 이름, 사진, 이메일과 이 서비스의 로그인 정보가
              삭제됩니다. Google 계정 자체는 유지됩니다.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">유지되는 회사 자료</dt>
            <dd className="mt-1 text-muted-foreground">
              프로젝트, 견적서와 공유 링크는 유지됩니다. 작성자와 처리 이력에는
              ‘탈퇴한 회원’으로 표시됩니다.
              {transfer?.status === "pending" &&
                transfer.toId === viewer.id &&
                " 받은 대표 관리자 이관 요청은 자동으로 취소됩니다."}
            </dd>
          </div>
        </dl>
      )}
      {step === "verify" && (
        <div className="grid min-w-0 gap-2">
          {viewer.hasPassword && (
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-16 w-full justify-start gap-3 rounded-xl p-3 text-left"
              onClick={() => advance("final", "password")}
            >
              <KeyRound aria-hidden className="size-5 text-muted-foreground" />
              <span className="min-w-0">
                비밀번호로 확인
                <span className="block truncate text-xs font-normal text-muted-foreground">
                  {viewer.email}
                </span>
              </span>
              <ChevronRight
                aria-hidden
                className="ml-auto text-muted-foreground"
              />
            </Button>
          )}
          {viewer.googleEmail && (
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-16 w-full justify-start gap-3 rounded-xl p-3 text-left"
              onClick={() => advance("final", "google")}
            >
              <GoogleMark />
              <span className="min-w-0">
                Google로 확인
                <span className="block truncate text-xs font-normal text-muted-foreground">
                  {viewer.googleEmail}
                </span>
              </span>
              <ChevronRight
                aria-hidden
                className="ml-auto text-muted-foreground"
              />
            </Button>
          )}
        </div>
      )}
      {step === "final" && (
        <div className="grid gap-4">
          <p className="flex items-center gap-2 rounded-xl bg-accent/60 p-3 text-sm font-medium">
            <ShieldCheck aria-hidden className="size-5 text-primary" />
            {method === "google" ? "Google" : "비밀번호"} 본인 확인 예시
          </p>
          <Label
            className="flex cursor-pointer items-start gap-2.5 text-sm leading-6 break-keep"
            htmlFor="withdraw-consent"
          >
            <Checkbox
              id="withdraw-consent"
              checked={agreed}
              onCheckedChange={setAgreed}
              className="mt-1"
            />
            삭제되는 정보와 유지되는 회사 자료를 확인했으며, 회원 탈퇴에
            동의합니다.
          </Label>
        </div>
      )}
      <p className="text-[13px] leading-5 break-keep text-muted-foreground">
        미리보기에서는 실제 본인 인증이나 계정 삭제가 이루어지지 않습니다.
      </p>
      <DialogFooter className="mx-0 mb-0 flex-row justify-end bg-transparent p-0 pt-4">
        <DialogClose
          render={<Button type="button" size="lg" variant="outline" />}
        >
          취소
        </DialogClose>
        {step === "info" && (
          <Button size="lg" onClick={() => advance("verify")}>
            본인 확인 단계로
            <ArrowRight aria-hidden />
          </Button>
        )}
        {step === "final" && (
          <Button
            size="lg"
            variant="destructive"
            onClick={finish}
            disabled={!agreed}
          >
            탈퇴 확정
          </Button>
        )}
      </DialogFooter>
    </DialogContent>
  )
}

export function WithdrawalSection() {
  const { viewer, members } = useMemberPreview()
  const [open, setOpen] = useState(false)
  if (viewer.status !== "approved") return null
  const allowed = canWithdraw(viewer, members)

  return (
    <section
      aria-labelledby="account-actions"
      className="min-w-0 rounded-2xl border bg-card px-5 py-6 shadow-xs sm:p-7"
    >
      <h2 id="account-actions" className="text-xl font-bold tracking-tight">
        계정 관리
      </h2>
      <div className="mt-4 flex items-center justify-between gap-4 max-sm:flex-col max-sm:items-start">
        <p
          id="withdraw-help"
          className="text-sm leading-6 break-keep text-muted-foreground"
        >
          {viewer.role === "owner" ? (
            <>
              대표 관리자는 다른 관리자에게 권한을 이관한 후 탈퇴할 수 있습니다.
              상대방이 요청을 수락하면 이관이 완료됩니다.
              <Link
                className="mt-2 block w-fit font-semibold text-primary hover:underline"
                href="/admin/users"
              >
                회원 관리로 이동
              </Link>
            </>
          ) : allowed ? (
            "탈퇴하면 개인 정보와 로그인 수단이 삭제되며 회사 견적은 유지됩니다."
          ) : (
            "대표 관리자 지정 상태를 확인해 주세요."
          )}
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger
            disabled={!allowed}
            render={
              <Button
                type="button"
                size="lg"
                variant="outline"
                aria-describedby="withdraw-help"
                className="text-destructive hover:bg-destructive/5 hover:text-destructive disabled:text-muted-foreground disabled:opacity-80 max-sm:w-full"
              />
            }
          >
            회원 탈퇴
          </DialogTrigger>
          {open && allowed && <WithdrawalDialog />}
        </Dialog>
      </div>
    </section>
  )
}
