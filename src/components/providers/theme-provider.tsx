"use client"

import { ThemeProvider as NextThemesProvider } from "next-themes"

/**
 * 다크모드 프로바이더 (next-themes 래퍼)
 * - attribute="class": <html>에 `dark` 클래스를 붙여 globals.css의 `.dark` 변수를 적용
 * - defaultTheme="system": 처음 방문 시 운영체제 설정을 따름
 * - disableTransitionOnChange: 테마 전환 순간의 색상 애니메이션 깜빡임 방지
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
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  )
}
