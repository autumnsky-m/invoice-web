import { ListChecks } from "lucide-react"
import { useRef } from "react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import type { QuoteFieldIssue } from "@/lib/quote/types"

type MissingFieldsDialogProps = {
  open: boolean
  fields: QuoteFieldIssue[]
  onConfirm: () => void
}

export function MissingFieldsDialog({
  open,
  fields,
  onConfirm,
}: MissingFieldsDialogProps) {
  const confirmRef = useRef<HTMLButtonElement>(null)
  const hasInvalid = fields.some((field) => field.message)
  const needsCompanyName = fields.some(
    ({ path }) => path === "supplier.companyName"
  )

  return (
    <AlertDialog open={open} onOpenChange={onConfirm}>
      <AlertDialogContent
        initialFocus={confirmRef}
        finalFocus={false}
        className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] grid-rows-[auto_minmax(4rem,1fr)_auto] overflow-y-auto rounded-2xl shadow-lg"
      >
        <AlertDialogHeader className="place-items-start gap-2 text-left">
          <AlertDialogTitle className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
              <ListChecks className="size-5" aria-hidden />
            </span>
            {hasInvalid
              ? "입력값을 확인해 주세요"
              : "필수 항목을 확인해 주세요"}
          </AlertDialogTitle>
          <AlertDialogDescription className="leading-6 break-keep">
            확인할 항목은 {fields.length}개입니다. 확인을 누르면 첫 번째
            항목으로 이동합니다.
            {needsCompanyName && (
              <span className="mt-1 block font-medium text-accent-foreground">
                법인명은 이 화면의 공급자 정보 또는 공급자 정보 설정에서
                입력하고 저장할 수 있습니다.
              </span>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ul
          aria-label={hasInvalid ? "확인할 항목" : "입력이 필요한 필수 항목"}
          tabIndex={0}
          className="max-h-80 min-w-0 list-disc space-y-1.5 overflow-y-auto overscroll-contain rounded-lg bg-muted/70 py-3 pr-3 pl-8 text-sm leading-5 wrap-anywhere marker:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {fields.map(({ path, label, message }) => (
            <li key={path}>
              <span className="font-medium">{label}</span>
              {hasInvalid && (
                <span className="ml-1 break-keep text-muted-foreground">
                  {" "}
                  {message ?? "필수 입력"}
                </span>
              )}
            </li>
          ))}
        </ul>
        <AlertDialogFooter>
          {/* 닫기 요청은 확인 버튼과 Esc 모두 같은 경로로 전달합니다. */}
          <AlertDialogCancel
            ref={confirmRef}
            variant="default"
            size="lg"
            className="min-w-24"
          >
            확인
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
