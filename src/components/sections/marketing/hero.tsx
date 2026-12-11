import { ArrowRight, Sparkles } from "lucide-react"
import Link from "next/link"

import { Container } from "@/components/common/container"
import { Icons } from "@/components/common/icons"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { siteConfig } from "@/config/site"

/** 랜딩 최상단 히어로 영역 */
export function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* 배경 그라데이션 장식 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-40 -z-10 h-[500px] bg-[radial-gradient(ellipse_at_top,var(--color-muted),transparent_70%)]"
      />
      <Container className="flex flex-col items-center py-24 text-center md:py-32">
        <Badge variant="secondary" className="mb-6">
          <Sparkles />
          Next.js 16 · React 19 · Tailwind CSS 4
        </Badge>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-balance sm:text-5xl md:text-6xl">
          아이디어를 가장 빠르게
          <br className="hidden sm:block" /> 웹 서비스로 만드세요
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-pretty text-muted-foreground">
          {siteConfig.description}. 레이아웃, 다크모드, 폼 검증, 데이터
          테이블까지 미리 준비되어 있어 바로 기능 개발을 시작할 수 있습니다.
        </p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <Link href="/dashboard" className={buttonVariants({ size: "lg" })}>
            시작하기
            <ArrowRight data-icon="inline-end" />
          </Link>
          <a
            href={siteConfig.links.github}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            <Icons.github data-icon="inline-start" />
            GitHub
          </a>
        </div>
      </Container>
    </section>
  )
}
