import { Logo } from "@/components/common/logo"
import { ThemeToggle } from "@/components/common/theme-toggle"

/** 인증(로그인·회원가입) 페이지 레이아웃 — 화면 중앙 카드 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center gap-6 bg-muted/40 p-6 md:p-10">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <Logo className="text-lg" />
      <main className="w-full max-w-sm">{children}</main>
    </div>
  )
}
