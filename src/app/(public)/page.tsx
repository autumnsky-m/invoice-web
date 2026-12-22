import { ArrowRight, Link2 } from "lucide-react"
import Link from "next/link"

import { ContactInfo } from "@/components/common/contact-info"
import { StatusMessage } from "@/components/common/status-message"

/** 주소만 입력한 방문자를 위한 안내입니다. 로그인 이동은 이 화면에만 둡니다(F016). */
export default function HomePage() {
  return (
    <StatusMessage
      icon={Link2}
      title="견적서는 받으신 링크로 열람합니다"
      description="로그인 없이 바로 확인할 수 있습니다."
      action={
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-accent-foreground underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          로그인
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      }
    >
      <ContactInfo condition="링크를 받지 못하셨다면" />
    </StatusMessage>
  )
}
