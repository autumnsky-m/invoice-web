import { RotateCcw, Trash2 } from "lucide-react"
import { useRef, useState, type ReactNode, type RefObject } from "react"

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
import { cn } from "@/lib/utils"

const labels = {
  move: ["휴지통으로 이동할까요?", "휴지통으로 이동"],
  restore: ["복원할까요?", "복원"],
  purge: ["영구 삭제할까요?", "영구 삭제"],
}

export function TrashDialog({
  action,
  open,
  onOpenChange,
  onConfirm,
  triggerRef,
  name,
  children,
}: {
  action: keyof typeof labels
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => Promise<boolean>
  triggerRef: RefObject<HTMLButtonElement | null>
  name: string
  children: ReactNode
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [pending, setPending] = useState(false)
  const Icon = action === "restore" ? RotateCcw : Trash2
  const [title, label] = labels[action]

  return (
    <AlertDialog
      open={open}
      onOpenChange={(value) => {
        if (!pending) onOpenChange(value)
      }}
    >
      <AlertDialogContent
        initialFocus={cancelRef}
        finalFocus={triggerRef}
        className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl shadow-lg"
      >
        <AlertDialogHeader className="place-items-start gap-2 text-left">
          <AlertDialogTitle className="flex items-center gap-2.5 text-lg font-semibold tracking-tight break-keep">
            <span
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-primary",
                action === "purge" && "bg-destructive/10 text-destructive"
              )}
            >
              <Icon className="size-4.5" aria-hidden />
            </span>
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription className="w-full text-left leading-6 break-keep">
            <strong className="mb-1 block font-semibold wrap-anywhere text-foreground">
              {name}
            </strong>
            {children}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row flex-wrap justify-end">
          <AlertDialogCancel ref={cancelRef} size="lg" disabled={pending}>
            취소
          </AlertDialogCancel>
          <AlertDialogAction
            type="button"
            size="lg"
            variant={action === "purge" ? "destructive" : "default"}
            disabled={pending}
            onClick={async () => {
              if (pending) return
              setPending(true)
              const done = await onConfirm()
              setPending(false)
              if (done) onOpenChange(false)
              else requestAnimationFrame(() => cancelRef.current?.focus())
            }}
          >
            {pending ? "처리 중" : label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
