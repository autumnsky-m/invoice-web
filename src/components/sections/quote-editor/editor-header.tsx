import {
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Save,
  Send,
  Undo2,
} from "lucide-react"
import type { Route } from "next"
import Link from "next/link"
import { useFormState } from "react-hook-form"
import { toast } from "sonner"
import { useCopyToClipboard } from "usehooks-ts"

import { QuoteLogo } from "@/components/common/quote-logo"
import { StatusBadge } from "@/components/common/status-badge"
import { MobileMenuButton } from "@/components/layout/operator-page-header"
import { Button, buttonVariants } from "@/components/ui/button"
import type { QuoteViewer } from "@/lib/quote/presence"
import type { QuoteStatus } from "@/lib/validations/quote"
import { cn } from "@/lib/utils"

import { PresenceAvatars } from "./presence-avatars"

export type EditorStatus = {
  status: QuoteStatus
  sharePath: Route<`/q/${string}`> | null
}

type EditorHeaderProps = EditorStatus & {
  logo: string | null
  actionRef: React.Ref<HTMLButtonElement>
  conflict: "quote" | "supplier" | null
  pending: boolean
  exporting: boolean
  onExport: () => void
  onSave: () => void
  onPublish: () => void
  onUnpublish: () => void
  onCheckShare: () => Promise<boolean | null>
  viewers: QuoteViewer[]
}

export function EditorHeader({
  logo,
  status,
  sharePath,
  conflict,
  pending,
  actionRef,
  exporting,
  onExport,
  onSave,
  onPublish,
  onUnpublish,
  onCheckShare,
  viewers,
}: EditorHeaderProps) {
  const { isDirty } = useFormState()
  const [, copy] = useCopyToClipboard()

  async function copyShareLink() {
    if (!sharePath) return
    const url = new URL(sharePath, window.location.origin).href
    const check = onCheckShare()
    const text = check.then((open) => {
      if (!open) throw new Error("열리지 않는 링크")
      return new Blob([url], { type: "text/plain" })
    })
    text.catch(() => {})
    const copied = () => toast.success("견적서 링크를 복사했습니다.")

    try {
      // Safari는 확인을 기다린 뒤의 복사를 막으므로 확인 중인 값을 먼저 맡깁니다.
      await navigator.clipboard.write([
        new ClipboardItem({ "text/plain": text }),
      ])
      copied()
    } catch {
      const open = await check
      if (open === false) toast.error("발행이 취소되어 링크가 열리지 않습니다.")
      else if (open === null)
        toast.error(
          "발행 상태를 확인하지 못해 복사하지 않았습니다. 다시 시도해 주세요."
        )
      else if (await copy(url)) copied()
      else
        toast.error(
          "링크를 복사하지 못했습니다. 클립보드 권한을 확인해 주세요."
        )
    }
  }

  const exportButton = (
    <Button
      type="button"
      variant="outline"
      size="lg"
      disabled={pending || exporting}
      aria-busy={exporting}
      onClick={onExport}
    >
      <FileSpreadsheet aria-hidden />
      {exporting ? "Excel 생성 중…" : "Excel 내보내기"}
    </Button>
  )

  return (
    <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b bg-card px-4 py-3 md:min-h-18 md:px-7">
      <div className="flex min-w-0 items-center gap-3 md:gap-4">
        <MobileMenuButton />
        {logo && (
          <>
            <QuoteLogo
              src={logo}
              className="h-8 max-w-16 sm:h-9 sm:max-w-[108px]"
            />
            <span aria-hidden className="h-5 w-px shrink-0 bg-border" />
          </>
        )}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h1 className="text-xl font-bold tracking-tight whitespace-nowrap md:text-2xl">
            견적 작성
          </h1>
          <StatusBadge status={status} />
          <span
            role="status"
            className="text-xs font-medium text-muted-foreground empty:hidden"
          >
            {pending ? "처리 중…" : isDirty && "저장하지 않은 변경 있음"}
          </span>
        </div>
      </div>
      <div className="ml-auto empty:hidden">
        <PresenceAvatars viewers={viewers} />
      </div>
      <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-[440px]:[&_svg]:hidden [&>button]:font-semibold max-sm:[&>button]:flex-auto max-sm:[&>button]:px-2">
        {status === "published" ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={pending || conflict === "quote"}
              onClick={onUnpublish}
            >
              <Undo2 aria-hidden />
              발행 취소
            </Button>
            <Button
              type="button"
              size="lg"
              ref={actionRef}
              onClick={copyShareLink}
              disabled={pending || conflict === "quote" || !sharePath}
            >
              <Link2 aria-hidden />
              링크 복사
            </Button>
            {sharePath && conflict !== "quote" && (
              <Link
                href={sharePath}
                target="_blank"
                rel="noopener noreferrer"
                prefetch={false}
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "font-semibold max-sm:flex-auto max-sm:px-2 max-[440px]:[&_svg]:hidden"
                )}
              >
                <ExternalLink aria-hidden />
                고객 화면 보기
              </Link>
            )}
            {exportButton}
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={pending || conflict === "quote"}
              ref={actionRef}
              onClick={onSave}
            >
              <Save aria-hidden />
              임시저장
            </Button>
            {exportButton}
            <Button
              type="button"
              size="lg"
              disabled={pending || conflict !== null}
              onClick={onPublish}
            >
              <Send aria-hidden />
              발행
            </Button>
          </>
        )}
      </div>
    </header>
  )
}
