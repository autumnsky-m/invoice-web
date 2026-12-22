import Image from "next/image"

import { cn } from "@/lib/utils"

// Google의 Web Light 버튼 원본에서 가운데 G 표시만 같은 비율로 보여 줍니다.
export function GoogleMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-block size-5 shrink-0 overflow-hidden rounded-full bg-white",
        className
      )}
    >
      <Image
        src="/google-signin.png"
        width={160}
        height={160}
        unoptimized
        alt=""
        className="absolute -top-1/2 -left-1/2 size-[200%] max-w-none"
      />
    </span>
  )
}
