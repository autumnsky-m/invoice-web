import { Container } from "@/components/common/container"
import { Logo } from "@/components/common/logo"

/**
 * 상단 헤더 — 로고만 표시합니다.
 * 고객용 화면이라 이동 메뉴·로그인·테마 전환을 두지 않고, 로고도 링크로 쓰지 않습니다.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/60">
      <Container className="flex h-14 items-center gap-4">
        <Logo asLink={false} />
      </Container>
    </header>
  )
}
