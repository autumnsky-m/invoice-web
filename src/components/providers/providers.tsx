"use client"

import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"

import { ThemeProvider } from "./theme-provider"

/**
 * 앱 전역 프로바이더 모음
 * 새 전역 프로바이더(예: 데이터 페칭 라이브러리)는 이곳에 추가하세요.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <TooltipProvider>
        {children}
        {/* 전역 토스트 알림 — 어디서든 `toast()`로 호출.
            ui/sonner.tsx는 저장된 테마를 따르므로 라이트 고정을 여기서 지정합니다. */}
        <Toaster theme="light" richColors closeButton position="bottom-right" />
      </TooltipProvider>
    </ThemeProvider>
  )
}
