"use client"

import { RotateCw } from "lucide-react"
import { useBoolean } from "usehooks-ts"

import { Button } from "@/components/ui/button"

export function ResendEmail() {
  const requested = useBoolean()
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-11 rounded-[10px]"
        onClick={requested.setTrue}
      >
        <RotateCw aria-hidden /> 인증 메일 다시 보내기
      </Button>
      {requested.value && (
        <p
          role="status"
          className="text-center text-sm leading-5 break-keep text-muted-foreground"
        >
          인증 메일 재전송은 이메일 연동 후 사용할 수 있습니다.
        </p>
      )}
    </>
  )
}
