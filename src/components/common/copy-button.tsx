"use client"

import { Check, Copy } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { useCopyToClipboard, useTimeout } from "usehooks-ts"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

type CopyButtonProps = {
  /** 복사할 텍스트 */
  value: string
  /** 접근성/툴팁 라벨 */
  label?: string
  className?: string
}

/**
 * 클립보드 복사 버튼
 * - 복사: usehooks-ts `useCopyToClipboard`
 * - 완료 아이콘 2초 후 원복: usehooks-ts `useTimeout`
 * - 결과 알림: sonner `toast`
 */
export function CopyButton({
  value,
  label = "복사",
  className,
}: CopyButtonProps) {
  const [, copy] = useCopyToClipboard()
  const [copied, setCopied] = useState(false)

  // copied가 true일 때만 2초 타이머 실행 (null이면 타이머 정지)
  useTimeout(() => setCopied(false), copied ? 2000 : null)

  async function handleCopy() {
    const ok = await copy(value)
    if (ok) {
      setCopied(true)
      toast.success("클립보드에 복사했습니다.")
    } else {
      toast.error("복사에 실패했습니다.")
    }
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className={className}
            onClick={handleCopy}
            aria-label={label}
          />
        }
      >
        {copied ? <Check /> : <Copy />}
      </TooltipTrigger>
      <TooltipContent>{copied ? "복사됨" : label}</TooltipContent>
    </Tooltip>
  )
}
