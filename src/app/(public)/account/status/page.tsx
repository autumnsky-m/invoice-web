import { CirclePause, Clock3, MailX } from "lucide-react"
import type { Metadata } from "next"

import { GoogleMark } from "@/components/common/google-mark"
import { GoogleApplication } from "@/components/forms/google-application"
import { AuthFrame, AuthLink } from "@/components/sections/auth/auth-frame"

export const metadata: Metadata = { title: "가입 상태" }

const notices = {
  pending: {
    title: "승인 대기 중입니다",
    description:
      "관리자가 가입 신청을 검토하고 있습니다. 승인되면 회사 견적을 관리할 수 있습니다.",
    detail: "검토 결과는 가입한 이메일로 안내해 드립니다.",
    icon: Clock3,
  },
  rejected: {
    title: "가입 신청이 거절되었습니다",
    description: "현재 계정으로는 회사 견적을 열 수 없습니다.",
    detail:
      "신청 정보는 거절 후 30일이 지나면 영구 삭제됩니다. 그 전에 대표 관리자가 직접 삭제할 수도 있습니다.",
    icon: MailX,
  },
  suspended: {
    title: "계정 이용이 중지되었습니다",
    description: "회사 견적과 공급자 정보에 대한 접근이 중지되었습니다.",
    detail: "다시 이용하려면 회사 관리자에게 재활성화를 요청해 주세요.",
    icon: CirclePause,
  },
}

export default async function AccountStatusPage({
  searchParams,
}: PageProps<"/account/status">) {
  const { example } = await searchParams
  const footer = <AuthLink href="/login">로그인으로 돌아가기</AuthLink>
  if (example === "google")
    return (
      <AuthFrame
        title="가입 신청"
        description="Google 계정의 이메일과 관리자에게 표시할 이름을 확인해 주세요."
        footer={footer}
      >
        <div className="flex items-center gap-3 rounded-xl border px-4 py-3">
          <GoogleMark />
          <div className="min-w-0">
            <p className="text-xs leading-5 text-muted-foreground">
              Google 계정 예시
            </p>
            <p className="text-sm font-semibold wrap-anywhere">
              haeun@example.com
            </p>
          </div>
        </div>
        <GoogleApplication />
      </AuthFrame>
    )
  const {
    title,
    description,
    detail,
    icon: Icon,
  } = notices[
    example === "rejected" || example === "suspended" ? example : "pending"
  ]
  return (
    <AuthFrame title={title} description={description} footer={footer}>
      <div className="flex gap-3 rounded-xl bg-accent/60 p-4 text-sm leading-6 break-keep">
        <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
        <p>{detail}</p>
      </div>
      <p className="text-center text-xs leading-5 break-keep text-muted-foreground">
        예시 화면입니다. 실제 신청이나 메일 발송은 없습니다.
      </p>
    </AuthFrame>
  )
}
