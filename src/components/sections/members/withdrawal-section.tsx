"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { finishLogout } from "@/components/sections/auth/logout"
import { actionFallback } from "@/lib/action-fallback"
import { changeMember } from "@/lib/auth/lifecycle"
import { RecheckButton } from "./role-dialog"

export function WithdrawalSection({
  id,
  owner,
  rechecked,
}: {
  id: string
  owner: boolean
  rechecked: boolean
}) {
  const [open, setOpen] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [busy, start] = useTransition()
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card px-5 py-5 shadow-xs sm:px-6">
      <div className="min-w-52 flex-1">
        <h2 className="font-semibold">회원 탈퇴</h2>
        <p className="mt-1.5 text-sm leading-6 break-keep text-muted-foreground">
          {owner
            ? "대표 관리자는 관리 책임을 넘긴 뒤 탈퇴합니다. 회사를 닫으려면 관리자 페이지의 [권한 관리]에서 삭제해 주세요."
            : "프로필과 로그인 정보가 삭제됩니다. 회사 문서와 공유 링크는 유지되고, 연차 기록은 이름과 함께 3년 보존합니다."}
        </p>
      </div>
      <Button
        variant="outline"
        size="lg"
        className="text-destructive hover:text-destructive disabled:text-muted-foreground max-sm:w-full"
        disabled={owner}
        onClick={() => {
          setAgreed(false)
          setOpen(true)
        }}
      >
        회원 탈퇴
      </Button>
      <AlertDialog
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value)
        }}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>회원 탈퇴를 진행할까요?</AlertDialogTitle>
            <AlertDialogDescription className="text-left leading-6 break-keep">
              이 서비스의 이름, 사진, 로그인 정보가 삭제되고 모든 기기에서
              로그아웃됩니다. Google 계정은 유지됩니다. 회사 문서와 공유 링크,
              익명 처리 이력은 남습니다. 회의록에 기록된 작성자·참석자·담당자
              이름도 유지됩니다. 다시 가입하려면 새로 승인을 받아야 합니다.
              {!rechecked && (
                <span className="mt-3 block font-medium text-primary">
                  현재 로그인한 Google 계정으로 본인 확인 후 10분 이내에 다시
                  회원 탈퇴를 선택해 주세요.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {rechecked && (
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={agreed}
                className="size-4 accent-primary"
                onChange={(e) => setAgreed(e.target.checked)}
              />
              삭제된 계정을 복구할 수 없음을 확인하고 탈퇴에 동의합니다.
            </label>
          )}
          <AlertDialogFooter className="flex-row flex-wrap justify-end">
            <AlertDialogCancel size="lg" disabled={busy}>
              취소
            </AlertDialogCancel>
            {rechecked ? (
              <Button
                variant="destructive"
                size="lg"
                disabled={!agreed || busy}
                onClick={() =>
                  start(async () => {
                    const result = await changeMember(
                      "withdraw",
                      id,
                      agreed
                    ).catch(actionFallback(null))
                    if (result === "ok" || result === "queued")
                      return finishLogout(result === "ok" ? "done" : "queued")
                    setOpen(false)
                    toast.error(
                      result === "recheck"
                        ? "본인 확인 시간이 만료되었습니다. 다시 확인해 주세요."
                        : result
                          ? "탈퇴하지 못했습니다. 현재 권한을 확인해 주세요."
                          : "탈퇴 결과를 확인하지 못했습니다. 새로고침 후 상태를 확인해 주세요."
                    )
                  })
                }
              >
                {busy ? "처리 중…" : "탈퇴 확정"}
              </Button>
            ) : (
              <RecheckButton />
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
