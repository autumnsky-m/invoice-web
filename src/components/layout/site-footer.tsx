import { Container } from "@/components/common/container"
import { Logo } from "@/components/common/logo"
import { siteConfig } from "@/config/site"

/** 하단 푸터 — 이동 메뉴 없이 로고와 저작권 표시만 둡니다. */
export function SiteFooter() {
  return (
    <footer className="border-t">
      <Container className="flex flex-col gap-2 py-8">
        <Logo asLink={false} />
        <p className="text-sm text-muted-foreground">
          © {new Date().getFullYear()} {siteConfig.name}. All rights reserved.
        </p>
      </Container>
    </footer>
  )
}
