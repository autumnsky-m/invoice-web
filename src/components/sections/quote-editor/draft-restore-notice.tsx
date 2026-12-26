import { History, Replace } from "lucide-react"
import { useFormState } from "react-hook-form"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

export function DraftRestoreNotice({
  onRestore,
  onDiscard,
  disabled,
  serverChanged,
}: {
  onRestore: () => void
  onDiscard: () => void
  disabled: boolean
  serverChanged: boolean
}) {
  const { isDirty } = useFormState()
  const confirmRestore = isDirty || serverChanged
  const restoreButton = (
    <Button
      type="button"
      className="h-9 px-4"
      disabled={disabled}
      onClick={confirmRestore ? undefined : onRestore}
    >
      불러오기
    </Button>
  )

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/15 bg-accent/60 px-4 py-3">
      <p
        role="status"
        className="flex items-center gap-2.5 font-medium break-keep"
      >
        <History className="size-5 shrink-0 text-primary" aria-hidden />
        <span>
          이 브라우저에 자동 보관된 내용이 있습니다.
          {serverChanged && (
            <span className="block text-sm font-normal">
              자동 보관 이후 저장된 견적이 변경되었습니다.
            </span>
          )}
          {isDirty && (
            <span className="block text-sm font-normal">
              불러오거나 버리기 전까지 새 입력은 자동 보관되지 않습니다.
            </span>
          )}
        </span>
      </p>
      <div className="ml-auto flex gap-2">
        <Button
          type="button"
          variant="ghost"
          className="h-9 hover:bg-card"
          disabled={disabled}
          onClick={onDiscard}
        >
          버리기
        </Button>
        {confirmRestore ? (
          <AlertDialog>
            <AlertDialogTrigger disabled={disabled} render={restoreButton} />
            <AlertDialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl shadow-lg">
              <AlertDialogHeader className="place-items-start gap-2 text-left">
                <AlertDialogTitle className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-warning text-warning-foreground">
                    <Replace className="size-4.5" aria-hidden />
                  </span>
                  {serverChanged
                    ? "보관한 내용을 불러올까요?"
                    : "현재 내용을 덮어쓸까요?"}
                </AlertDialogTitle>
                <AlertDialogDescription className="leading-6 break-keep">
                  {serverChanged &&
                    "자동 보관 이후 저장된 견적이 변경되었습니다. 불러온 내용은 기존 견적에 덮어쓸 수 없고 새 견적으로만 저장할 수 있습니다. "}
                  {isDirty
                    ? "보관한 내용을 불러오면 지금 수정한 내용은 사라집니다."
                    : !serverChanged &&
                      "보관한 내용으로 화면을 바꿉니다. 상단 임시저장을 누르면 기존 견적에 덮어씁니다."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="flex-row flex-wrap justify-end">
                <AlertDialogCancel size="lg">취소</AlertDialogCancel>
                <AlertDialogAction
                  type="button"
                  size="lg"
                  disabled={disabled}
                  onClick={onRestore}
                >
                  {serverChanged ? "불러오기" : "덮어쓰기"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          restoreButton
        )}
      </div>
    </div>
  )
}
