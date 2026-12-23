import { useEffect, useRef, useState } from "react"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

// 한 줄에 다 보이는 값은 키보드 탭 순서에 추가하지 않습니다.
export function MemberText({
  value,
  label,
  className,
}: {
  value: string
  label?: string
  className?: string
}) {
  const container = useRef<HTMLSpanElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const [clipped, setClipped] = useState(false)
  const [mode, setMode] = useState<"preview" | "pressed" | null>(null)

  useEffect(() => {
    const element = container.current
    if (!element) return
    const measure = () => {
      const node = text.current
      if (!node) return
      const overflow = node.scrollWidth > node.clientWidth
      setClipped(overflow)
      if (!overflow) setMode(null)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    void document.fonts.ready.then(measure)
    return () => observer.disconnect()
  }, [value])

  const content = (
    <span ref={text} className="block truncate">
      {label && <span className="sr-only">{label} </span>}
      {value}
    </span>
  )

  return (
    <span ref={container} className={cn("block max-w-full min-w-0", className)}>
      {clipped ? (
        <Tooltip
          open={mode !== null}
          onOpenChange={(open, details) => {
            // 터치 직후 브라우저가 보낸 마우스 이탈 이벤트로 닫히지 않게 합니다.
            if (mode === "pressed" && details.reason === "trigger-hover") return
            setMode(open ? "preview" : null)
          }}
        >
          <TooltipTrigger
            type="button"
            className="block w-full cursor-help rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring"
            closeOnClick={false}
            onClick={() => setMode(mode === "pressed" ? null : "pressed")}
          >
            {content}
          </TooltipTrigger>
          <TooltipContent
            role="tooltip"
            className="max-w-[min(20rem,calc(100vw-2rem))] wrap-anywhere select-text"
          >
            {value}
          </TooltipContent>
        </Tooltip>
      ) : (
        content
      )}
    </span>
  )
}
