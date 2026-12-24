import { notFound } from "next/navigation"
import { emailAuthEnabled } from "@/config/auth"
import { MailCheck } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { AuthFrame, AuthLink } from "@/components/sections/auth/auth-frame"
import { ResendEmail } from "@/components/sections/auth/resend-email"
import { buttonVariants } from "@/components/ui/button"

export const metadata: Metadata = { title: "이메일 인증 안내" }

export default function VerifyEmailPage() {
  if (!emailAuthEnabled) notFound()
  return (
    <AuthFrame
      title="이메일 인증 안내"
      description="가입에 사용한 이메일에서 인증 링크를 열어 주세요. 인증을 마치면 관리자가 가입을 검토합니다."
      footer={<AuthLink href="/login">로그인으로 돌아가기</AuthLink>}
    >
      <div className="flex gap-3 rounded-xl bg-accent/60 p-4 text-sm leading-6 break-keep">
        <MailCheck
          aria-hidden
          className="mt-0.5 size-5 shrink-0 text-primary"
        />
        <p>
          현재 미리보기에서는 계정이 생성되지 않으며 인증 메일도 발송되지
          않습니다.
        </p>
      </div>
      <div className="grid gap-3">
        <Link
          href="/account/status"
          className={buttonVariants({
            className: "h-12 rounded-[10px] text-base font-semibold",
          })}
        >
          가입 상태 예시 보기
        </Link>
        <ResendEmail />
      </div>
    </AuthFrame>
  )
}
