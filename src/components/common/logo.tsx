import { Rocket } from "lucide-react"
import Link from "next/link"

import { siteConfig } from "@/config/site"
import { cn } from "@/lib/utils"

/**
 * 로고 마크(아이콘 부분)만 — 로고를 바꾸려면 이 컴포넌트만 수정하세요.
 * 사이트 로고(Logo)와 대시보드 사이드바 상단이 함께 사용합니다.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground",
        className
      )}
    >
      <Rocket className="size-4" />
    </span>
  )
}

type LogoProps = {
  className?: string
  /** false면 아이콘만 표시 */
  showName?: boolean
}

/** 사이트 로고 — 클릭하면 홈으로 이동 */
export function Logo({ className, showName = true }: LogoProps) {
  return (
    <Link
      href="/"
      className={cn("flex items-center gap-2 font-semibold", className)}
    >
      <LogoMark />
      {showName && <span>{siteConfig.name}</span>}
    </Link>
  )
}
