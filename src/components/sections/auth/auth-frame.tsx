import type { ReactNode } from "react"
import type { Route } from "next"
import Link from "next/link"

import { GoogleButton } from "@/components/common/google-button"
import { QuoteIllustration } from "@/components/layout/quote-illustration"
import { Card, CardContent } from "@/components/ui/card"

export function AuthFrame({
  title,
  description,
  children,
  footer,
}: {
  title: string
  description: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <section
      aria-labelledby="auth-title"
      className="grid flex-1 place-items-center px-4 py-6 sm:px-6 sm:py-9"
    >
      <Card className="grid w-full max-w-md grid-cols-1 gap-0 rounded-2xl py-0 shadow-sm md:max-w-[816px] md:grid-cols-[0.85fr_1.15fr]">
        <div className="hidden min-w-0 place-items-center overflow-hidden border-r bg-accent/60 md:grid">
          <QuoteIllustration />
        </div>
        <CardContent className="grid min-w-0 gap-5 px-5 py-7 sm:px-10 sm:py-8">
          <div className="space-y-1.5">
            <h1 id="auth-title" className="text-2xl font-bold tracking-tight">
              {title}
            </h1>
            <div className="text-[15px] leading-6 break-keep text-muted-foreground">
              {description}
            </div>
          </div>
          {children}
          {footer && (
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              {footer}
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  )
}

export function AuthLink({
  href,
  children,
}: {
  href: Route
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      className="rounded-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </Link>
  )
}

export function GoogleOption() {
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        또는
      </div>
      <GoogleButton />
      <p className="text-[13px] leading-5 break-keep text-muted-foreground">
        Google 이메일이 다르면 기존 계정으로 로그인한 뒤 내 계정에서 Google
        계정을 연결해 주세요.
      </p>
    </div>
  )
}
