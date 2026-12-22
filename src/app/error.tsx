"use client"

import { PublicShell } from "@/components/layout/public-shell"
import { LoadError } from "@/components/sections/load-error"

/** 원본 오류와 요청 정보는 안내 화면에 전달하지 않습니다(F015). */
export default function ErrorPage({
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  return (
    <PublicShell>
      <LoadError retry={retry} />
    </PublicShell>
  )
}
