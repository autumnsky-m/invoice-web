"use client"

import { Check, Mail, ShieldCheck } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import { GoogleMark } from "@/components/common/google-mark"
import { MemberAvatar } from "@/components/common/member-avatar"
import { useMemberPreview } from "@/components/providers/member-preview-provider"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogClose,
  DialogTrigger,
} from "@/components/ui/dialog"
import { canDisconnectGoogle, roleLabels, statusLabels } from "@/lib/members"
import { cn } from "@/lib/utils"

import { IncomingTransfer } from "./incoming-transfer"
import { ProfileDialog } from "./profile-dialog"
import { WithdrawalSection } from "./withdrawal-section"

function GoogleConnection({ exampleEmail }: { exampleEmail: string }) {
  const { viewer, previewConnection } = useMemberPreview()
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<"verify" | "google">("verify")
  const linked = viewer.googleEmail
  const locked = !!linked && !canDisconnectGoogle(viewer)
  function showExample() {
    previewConnection(linked ? null : exampleEmail)
    setOpen(false)
    toast.info(
      linked ? "연결 해제 예시입니다." : "Google 계정 연결 예시입니다.",
      { description: "실제 로그인 방식은 변경되지 않았습니다." }
    )
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setStep("verify")
        setOpen(next)
      }}
    >
      <DialogTrigger
        disabled={locked}
        render={
          <Button variant="outline" size="lg" className="max-sm:w-full" />
        }
      >
        {linked ? "연결 해제" : "Google 계정 연결"}
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto rounded-2xl p-6"
      >
        <DialogHeader>
          <DialogTitle aria-live="polite" className="text-lg font-bold">
            {linked
              ? "Google 계정 연결을 해제할까요?"
              : step === "verify"
                ? "기존 계정 본인 확인"
                : "Google 계정 인증"}
          </DialogTitle>
          <DialogDescription className="leading-6 break-keep">
            {linked
              ? "해제 후에는 가입 이메일과 비밀번호로 로그인할 수 있습니다."
              : step === "verify"
                ? "다른 이메일의 Google 계정을 연결하려면 현재 계정의 비밀번호로 본인을 먼저 확인합니다."
                : "연결할 Google 계정으로 인증합니다. 다른 회원이 사용 중인 Google 계정은 연결할 수 없습니다."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-secondary px-3 py-3 text-sm font-medium wrap-anywhere">
            {linked || step === "google" ? (
              <GoogleMark />
            ) : (
              <Mail className="size-5 shrink-0" aria-hidden />
            )}
            {linked || (step === "verify" ? viewer.email : exampleEmail)}
          </div>
          <p className="text-xs leading-5 break-keep text-muted-foreground">
            {!linked && step === "verify"
              ? "미리보기에서는 비밀번호 입력 없이 다음 단계로 이동합니다."
              : "예시 화면입니다. 실제 계정은 변경되지 않습니다."}
          </p>
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" size="lg" />}>
            취소
          </DialogClose>
          {linked || step === "google" ? (
            <Button
              size="lg"
              variant={linked ? "destructive" : "default"}
              onClick={showExample}
            >
              {linked ? "해제 예시 보기" : "연결 예시 보기"}
            </Button>
          ) : (
            <Button size="lg" onClick={() => setStep("google")}>
              Google 인증 단계 보기
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function AccountSettings({ exampleEmail }: { exampleEmail: string }) {
  const { viewer } = useMemberPreview()
  const linked = viewer.googleEmail

  return (
    <div className="flex-1 bg-background/70 px-4 py-6 sm:p-7 lg:rounded-b-2xl lg:p-9">
      <div className="mx-auto grid max-w-5xl items-start gap-5 xl:grid-cols-[18rem_minmax(0,1fr)]">
        <section
          aria-label="회원 정보"
          className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-2xl border bg-card p-5 shadow-xs sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:p-6 xl:grid-cols-1 xl:justify-items-center xl:gap-5 xl:py-8 xl:text-center"
        >
          <MemberAvatar
            name={viewer.name}
            photo={viewer.photo}
            className="size-14 text-2xl xl:size-20 xl:text-3xl"
          />
          <div className="min-w-0">
            <h2 className="text-xl font-bold tracking-tight wrap-anywhere">
              {viewer.name}
            </h2>
            <p className="mt-1 text-sm wrap-anywhere text-muted-foreground">
              {viewer.email}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium xl:justify-center">
              <span className="rounded-md bg-secondary px-2.5 py-1">
                {roleLabels[viewer.role]}
              </span>
              <span className="flex items-center gap-1 rounded-md bg-accent px-2.5 py-1 text-primary">
                <Check aria-hidden className="size-3.5" />
                {statusLabels[viewer.status]}
              </span>
            </div>
          </div>
          <div className="col-span-full sm:col-span-1 xl:w-full">
            <ProfileDialog />
          </div>
        </section>
        <div className="grid min-w-0 gap-5">
          <IncomingTransfer />
          <section
            aria-labelledby="login-methods"
            className="min-w-0 rounded-2xl border bg-card px-5 py-6 shadow-xs sm:p-7"
          >
            <h2 id="login-methods" className="text-xl font-bold tracking-tight">
              로그인 방식
            </h2>
            <div className="mt-2 divide-y">
              {viewer.hasPassword && (
                <div className="flex flex-wrap items-center justify-between gap-4 py-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent">
                      <Mail className="size-5 text-primary" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold">이메일과 비밀번호</h3>
                      <p className="mt-1 text-sm wrap-anywhere text-muted-foreground">
                        {viewer.email}
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/account/settings/password"
                    className={cn(
                      buttonVariants({
                        variant: "outline",
                        size: "lg",
                        className: "max-sm:w-full",
                      })
                    )}
                  >
                    비밀번호 변경
                  </Link>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-4 py-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl border bg-white">
                    <GoogleMark />
                  </span>
                  <div className="min-w-0">
                    <h3 className="flex items-center gap-2 font-semibold">
                      Google{" "}
                      {linked && (
                        <span className="text-xs font-medium text-primary">
                          연결됨
                        </span>
                      )}
                    </h3>
                    <p
                      aria-live="polite"
                      className="mt-1 text-sm wrap-anywhere text-muted-foreground"
                    >
                      {linked ?? "연결된 계정 없음"}
                    </p>
                  </div>
                </div>
                <GoogleConnection exampleEmail={exampleEmail} />
              </div>
            </div>
            <div className="flex gap-3 rounded-xl bg-accent/50 p-4 text-sm leading-6 break-keep">
              <ShieldCheck
                aria-hidden
                className="mt-0.5 size-5 shrink-0 text-primary"
              />
              <p>
                {!linked
                  ? "인증된 이메일이 같으면 자동으로 연결됩니다. 이메일이 다르면 본인 확인 후 직접 연결할 수 있습니다."
                  : canDisconnectGoogle(viewer)
                    ? "어느 방식으로 로그인해도 같은 회원 계정과 기존 견적을 이용합니다."
                    : "Google이 유일한 로그인 수단입니다. 다른 로그인 수단이 있어야 연결을 해제할 수 있습니다."}
              </p>
            </div>
            <p className="mt-4 text-xs leading-5 break-keep text-muted-foreground">
              미리보기에서는 실제 인증을 하지 않으며 새로고침하면 초기화됩니다.
            </p>
          </section>
          <WithdrawalSection />
        </div>
      </div>
    </div>
  )
}
