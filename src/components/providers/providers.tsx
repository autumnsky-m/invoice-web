"use client"

import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"

/**
 * 앱 전역 프로바이더 모음
 * 새 전역 프로바이더(예: 데이터 페칭 라이브러리)는 이곳에 추가하세요.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      {children}
      <Toaster theme="light" richColors closeButton position="bottom-right" />
    </TooltipProvider>
  )
}
