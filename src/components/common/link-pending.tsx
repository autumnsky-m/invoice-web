"use client"

import { LoaderCircle } from "lucide-react"
import { useLinkStatus } from "next/link"

import { cn } from "@/lib/utils"

/** `Link` 안에 두면 화면이 바뀌기 전까지 진행 표시를 보여 줍니다. */
export function LinkPending({ className }: { className?: string }) {
  const { pending } = useLinkStatus()
  // 자리를 미리 차지해 두고, 금방 바뀌는 이동에서는 깜빡이지 않게 늦춰 보입니다.
  return (
    <LoaderCircle
      aria-hidden
      className={cn(
        "size-4 shrink-0 opacity-0",
        pending &&
          "opacity-60 transition-opacity delay-100 motion-safe:animate-spin",
        className
      )}
    />
  )
}
