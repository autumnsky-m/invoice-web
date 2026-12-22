import { FileText } from "lucide-react"
import Link from "next/link"

import { siteConfig } from "@/config/site"
import { cn } from "@/lib/utils"

/**
 * 로고 마크(아이콘 부분)만 — 로고를 바꾸려면 이 컴포넌트만 수정하세요.
 * 사이트 로고(Logo)가 사용합니다.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs",
        className
      )}
    >
      {/* TODO: 발행자의 실제 로고 파일이 정해지면 이 아이콘을 교체 */}
      <FileText aria-hidden className="size-4 -rotate-6" strokeWidth={1.8} />
      <span
        aria-hidden
        className="absolute right-[14%] bottom-[14%] size-[19%] rounded-full bg-highlight ring-2 ring-primary"
      />
    </span>
  )
}

type LogoProps = {
  className?: string
  /** false면 아이콘만 표시 */
  showName?: boolean
  /** false면 홈 링크 없이 로고만 표시 (고객용 화면은 이동 링크를 두지 않음) */
  asLink?: boolean
}

/** 사이트 로고 — 기본은 클릭하면 홈으로 이동 */
export function Logo({ className, showName = true, asLink = true }: LogoProps) {
  const classes = cn("flex items-center gap-2 font-semibold", className)
  const content = (
    <>
      <LogoMark />
      {showName && <span>{siteConfig.name}</span>}
    </>
  )

  if (!asLink) return <div className={classes}>{content}</div>

  return (
    <Link href="/" className={classes}>
      {content}
    </Link>
  )
}
