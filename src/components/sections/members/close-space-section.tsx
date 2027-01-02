"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { actionFallback } from "@/lib/action-fallback"
import { closeSpace } from "@/lib/auth/workspace-actions"
import { RecheckButton } from "./role-dialog"

const errors: Record<string, string> = {
  recheck: "본인 확인 시간이 만료되었습니다. 다시 확인해 주세요.",
  mfa: "Google OTP 확인이 필요합니다. 다시 로그인해 주세요.",
  name: "회사명이 다릅니다.",
}

// 회사는 관리자 화면에서, 개인 계정은 내 계정에서 삭제합니다.
export function CloseSpaceSection({
  personal,
  name,
  rechecked,
}: {
  personal: boolean
  name: string
  rechecked: boolean
}) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState("")
  const [agreed, setAgreed] = useState(false)
  const [busy, start] = useTransition()
  const label = personal ? "계정 삭제" : "회사 삭제하고 탈퇴"
  const ready = personal ? agreed : typed.trim() === name
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card px-5 py-5 shadow-xs sm:px-6">
      <div className="min-w-52 flex-1">
        <h2 className="font-semibold">{label}</h2>
        <p className="mt-1.5 text-sm leading-6 break-keep text-muted-foreground">
          {personal
            ? "견적·회의록을 포함한 모든 자료와 계정을 삭제합니다."
            : "회사를 닫을 때 씁니다. 모든 자료와 회원 소속이 삭제됩니다. 회사를 계속 운영하면 관리 책임을 넘겨 주세요."}
        </p>
      </div>
      <Button
        variant="outline"
        size="lg"
        className="text-destructive hover:text-destructive max-sm:w-full"
        onClick={() => {
          setTyped("")
          setAgreed(false)
          setOpen(true)
        }}
      >
        {label}
      </Button>
      <AlertDialog
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value)
        }}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{label}할까요?</AlertDialogTitle>
            <AlertDialogDescription className="text-left leading-6 break-keep">
              지금 바로 {personal ? "사용이" : "모든 회원의 사용과"} 고객에게
              보낸 링크가 멈춥니다. 30일 뒤 견적, 회의록, 공급자 정보와 이미지,
              계정 정보를 영구 삭제하며 되돌릴 수 없습니다. 30일 안에는 다시
              로그인해 취소할 수 있습니다.
              {!rechecked && (
                <span className="mt-3 block font-medium text-primary">
                  현재 로그인한 Google 계정으로 본인 확인 후 10분 이내에 다시
                  선택해 주세요.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {rechecked &&
            (personal ? (
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={agreed}
                  className="size-4 accent-primary"
                  onChange={(event) => setAgreed(event.target.checked)}
                />
                위 내용을 확인했고 계정 삭제에 동의합니다.
              </label>
            ) : (
              <label className="grid gap-1.5 text-sm font-medium">
                <span className="wrap-anywhere">
                  확인을 위해 회사명(<strong>{name}</strong>)을 입력해 주세요.
                </span>
                <Input
                  value={typed}
                  autoComplete="off"
                  onChange={(event) => setTyped(event.target.value)}
                />
              </label>
            ))}
          <AlertDialogFooter className="flex-row flex-wrap justify-end">
            <AlertDialogCancel size="lg" disabled={busy}>
              취소
            </AlertDialogCancel>
            {rechecked ? (
              <Button
                variant="destructive"
                size="lg"
                disabled={!ready || busy}
                onClick={() =>
                  start(async () => {
                    const result = await closeSpace(
                      personal ? name : typed
                    ).catch(actionFallback("failed"))
                    if (result === "ok")
                      return window.location.replace("/account/status")
                    setOpen(false)
                    toast.error(
                      errors[result] ??
                        "삭제하지 못했습니다. 새로고침한 뒤 다시 시도해 주세요."
                    )
                  })
                }
              >
                {busy ? "처리 중…" : "삭제"}
              </Button>
            ) : (
              <RecheckButton admin={!personal} />
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
