import Image from "next/image"

import { imageLimits } from "@/lib/supplier-images"
import { cn } from "@/lib/utils"

/** 로고의 실제 비율만큼만 너비를 차지해 제목과의 간격을 일정하게 유지합니다. */
export function QuoteLogo({
  src,
  className,
}: {
  src: string
  className: string
}) {
  return (
    <Image
      unoptimized
      src={src}
      alt="회사 로고"
      {...imageLimits.logo}
      className={cn("w-auto shrink-0 object-contain", className)}
    />
  )
}
