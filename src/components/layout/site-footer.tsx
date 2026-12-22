import { Container } from "@/components/common/container"
import { LogoMark } from "@/components/common/logo"
import { siteConfig } from "@/config/site"

/** 공개 화면의 하단에는 이동 링크 없이 로고와 저작권 표시만 둡니다. */
export function SiteFooter() {
  return (
    <footer className="border-t">
      <Container className="flex items-center gap-2.5 py-5 sm:py-6">
        <LogoMark className="size-6" />
        <p className="text-[13px] text-muted-foreground">
          © {new Date().getFullYear()} {siteConfig.name}
        </p>
      </Container>
    </footer>
  )
}
