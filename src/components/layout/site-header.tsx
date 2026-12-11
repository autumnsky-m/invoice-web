import Link from "next/link"

import { Container } from "@/components/common/container"
import { Icons } from "@/components/common/icons"
import { Logo } from "@/components/common/logo"
import { ThemeToggle } from "@/components/common/theme-toggle"
import { buttonVariants } from "@/components/ui/button"
import { siteConfig } from "@/config/site"
import { cn } from "@/lib/utils"

import { MainNav } from "./main-nav"
import { MobileNav } from "./mobile-nav"

/** 마케팅 페이지 상단 헤더 — 스크롤해도 상단에 고정, 반투명 블러 배경 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/60">
      <Container className="flex h-14 items-center gap-4">
        <MobileNav />
        <Logo />
        <MainNav className="ml-4" />
        <div className="ml-auto flex items-center gap-1">
          {/* 링크는 Button 대신 <a>/<Link>에 buttonVariants 스타일을 적용 (Base UI 권장) */}
          <a
            href={siteConfig.links.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className={buttonVariants({ variant: "ghost", size: "icon" })}
          >
            <Icons.github />
          </a>
          <ThemeToggle />
          <Link
            href="/login"
            className={cn(
              buttonVariants({ size: "sm" }),
              "ml-2 hidden sm:inline-flex"
            )}
          >
            로그인
          </Link>
        </div>
      </Container>
    </header>
  )
}
