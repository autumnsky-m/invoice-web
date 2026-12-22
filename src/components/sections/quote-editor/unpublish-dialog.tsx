import { Link2Off, LoaderCircle } from "lucide-react"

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

export function UnpublishDialog({
  open,
  onOpenChange,
  onConfirm,
  pending,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  pending: boolean
}) {
  return (
    <AlertDialog open={open} onOpenChange={pending ? undefined : onOpenChange}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl shadow-lg">
        <AlertDialogHeader className="place-items-start gap-2 text-left">
          <AlertDialogTitle className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-warning text-warning-foreground">
              <Link2Off className="size-4.5" aria-hidden />
            </span>
            견적서 발행을 취소할까요?
          </AlertDialogTitle>
          <AlertDialogDescription className="leading-6 break-keep">
            고객의 공유 링크가 닫히고 견적서는 작성 중으로 돌아갑니다. 다시
            발행하면 기존 문서번호와 링크를 그대로 사용합니다.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row flex-wrap justify-end">
          <AlertDialogCancel size="lg" disabled={pending}>
            뒤로 가기
          </AlertDialogCancel>
          <AlertDialogAction
            type="button"
            size="lg"
            disabled={pending}
            aria-busy={pending}
            onClick={onConfirm}
          >
            {pending && (
              <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
            )}
            발행 취소 확인
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
