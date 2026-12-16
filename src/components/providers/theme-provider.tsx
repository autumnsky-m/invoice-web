"use client"

import { ThemeProvider as NextThemesProvider } from "next-themes"

/**
 * 테마 프로바이더 (next-themes 래퍼)
 * - forcedTheme="light": 고객용 견적서 화면은 기기의 다크 모드 설정과 관계없이 라이트 테마로 고정합니다(PRD).
 *   저장된 테마 설정은 바꾸지 않고, `setTheme`는 동작하지 않습니다.
 * - attribute="class": <html>에 테마 클래스를 붙여 globals.css의 변수를 적용
 * - 나머지 옵션과 globals.css의 `.dark` 변수는 다크모드를 다시 켤 때를 위해 남겨 둡니다.
 *   (다시 켜려면 세 곳을 함께 되돌립니다: 여기의 forcedTheme, providers.tsx의 Toaster theme,
 *   layout.tsx의 viewport.themeColor. 하나만 되돌리면 토스트나 상단 바 색만 라이트로 남습니다.)
 */
export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      forcedTheme="light"
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  )
}
