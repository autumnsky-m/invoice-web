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
import type { TeamLeave } from "@/lib/leave/rpc"
import { cancelLeave } from "@/lib/leave-store/actions"

import { useLeaveSave } from "./use-leave-save"

type Leave = Pick<
  TeamLeave,
  "id" | "unit" | "half" | "startsAt" | "minutes" | "startsOn" | "endsOn"
>

export function CancelLeaveButton({
  leave,
  name,
}: {
  leave: Leave
  /** 남의 휴가를 취소할 때의 이름 */
  name?: string
}) {
  const [busy, run] = useLeaveSave()
  const [open, setOpen] = useState(false)
  const label = [name, leavePeriodLabel(leave), leaveTimeLabel(leave)]
    .filter(Boolean)
    .join(" ")
  return (
    <>
      <Button
        variant="outline"
        disabled={busy}
        aria-label={`${label} 휴가 취소`}
        onClick={() => setOpen(true)}
      >
        취소
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>이 휴가를 취소할까요?</AlertDialogTitle>
            <AlertDialogDescription>{label}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>닫기</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setOpen(false)
                run(() => cancelLeave(leave.id), "휴가를 취소했습니다.")
              }}
            >
              휴가 취소
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
