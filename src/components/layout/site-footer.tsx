import Link from "next/link"

import { Container } from "@/components/common/container"
import { Logo } from "@/components/common/logo"
import { siteConfig } from "@/config/site"

/** 마케팅 페이지 하단 푸터 */
export function SiteFooter() {
  return (
    <footer className="border-t">
      <Container className="flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <Logo />
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} {siteConfig.name}. All rights reserved.
          </p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2">
          {[...siteConfig.mainNav, ...siteConfig.footerNav].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.title}
            </Link>
          ))}
        </nav>
      </Container>
    </footer>
  )
}
