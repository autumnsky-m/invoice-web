"use client"

import { useState } from "react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { leavePeriodLabel, leaveTimeLabel } from "@/lib/leave/labels"
import type { LeaveSaveResult, TeamLeave } from "@/lib/leave/rpc"
import { cancelLeave, deleteLeave } from "@/lib/leave-store/actions"

import { useLeaveSave } from "./use-leave-save"

type Leave = Pick<
  TeamLeave,
  "id" | "unit" | "half" | "startsAt" | "minutes" | "startsOn" | "endsOn"
>

const leaveName = (leave: Leave, name?: string) =>
  [name, leavePeriodLabel(leave), leaveTimeLabel(leave)]
    .filter(Boolean)
    .join(" ")

/** 확인을 받고 실행하는 버튼 */
function ConfirmButton({
  text,
  ariaLabel,
  title,
  description,
  confirm,
  action,
  done,
  destructive,
}: {
  text: string
  ariaLabel: string
  title: string
  description: string
  confirm: string
  action: () => Promise<LeaveSaveResult>
  done: string
  /** 되돌릴 수 없는 실행 */
  destructive?: boolean
}) {
  const [busy, run] = useLeaveSave()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        variant="outline"
        disabled={busy}
        aria-label={ariaLabel}
        onClick={() => setOpen(true)}
      >
        {text}
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>닫기</AlertDialogCancel>
            <AlertDialogAction
              variant={destructive ? "destructive" : "default"}
              onClick={() => {
                setOpen(false)
                run(action, done)
              }}
            >
              {confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export function CancelLeaveButton({
  leave,
  name,
}: {
  leave: Leave
  /** 남의 휴가를 취소할 때의 이름 */
  name?: string
}) {
  const label = leaveName(leave, name)
  return (
    <ConfirmButton
      text="취소"
      ariaLabel={`${label} 휴가 취소`}
      title="이 휴가를 취소할까요?"
      description={label}
      confirm="휴가 취소"
      action={() => cancelLeave(leave.id)}
      done="휴가를 취소했습니다."
    />
  )
}

export function DeleteLeaveButton({ leave }: { leave: Leave }) {
  const label = `${leave.startsOn.slice(0, 4)}년 ${leaveName(leave)}`
  return (
    <ConfirmButton
      text="삭제"
      ariaLabel={`${label} 기록 삭제`}
      title="취소한 신청을 삭제할까요?"
      description={`${label}. 삭제하면 되돌릴 수 없습니다.`}
      confirm="삭제"
      action={() => deleteLeave(leave.id)}
      done="삭제했습니다."
      destructive
    />
  )
}
