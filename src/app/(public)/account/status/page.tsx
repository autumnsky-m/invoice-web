import { CirclePause, Clock3, MailX } from "lucide-react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { GoogleMark } from "@/components/common/google-mark"
import { GoogleApplication } from "@/components/forms/google-application"
import { LogoutButton } from "@/components/sections/auth/logout"
import { getViewer } from "@/lib/auth/session"
import { homeFor } from "@/lib/auth/navigation"
import { AuthFrame } from "@/components/sections/auth/auth-frame"

export const metadata: Metadata = { title: "가입 상태" }

const notices = {
  withdrawn: {
    title: "탈퇴한 계정입니다",
    description: "이 계정으로는 회사 견적을 열 수 없습니다.",
    detail: "다시 이용하려면 대표 관리자에게 문의해 주세요.",
    icon: CirclePause,
  },
  pending: {
    title: "승인 대기 중입니다",
    description:
      "관리자가 가입 신청을 검토하고 있습니다. 승인되면 회사 견적을 관리할 수 있습니다.",
    detail: "승인이 끝나면 아래에서 상태를 다시 확인해 주세요.",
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

export default async function AccountStatusPage() {
  const viewer = await getViewer()
  if (
    viewer.status === "signed-out" ||
    viewer.status === "approved" ||
    viewer.status === "unavailable"
  )
    redirect(homeFor(viewer.status))
  const footer = <LogoutButton />
  if (viewer.status === "applicant")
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
              Google 계정
            </p>
            <p className="text-sm font-semibold wrap-anywhere">
              {viewer.email}
            </p>
          </div>
        </div>
        <GoogleApplication name={viewer.name} />
      </AuthFrame>
    )
  const { title, description, detail, icon: Icon } = notices[viewer.status]
  return (
    <AuthFrame title={title} description={description} footer={footer}>
      <div className="flex gap-3 rounded-xl bg-accent/60 p-4 text-sm leading-6 break-keep">
        <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
        <p>{detail}</p>
      </div>
      <p className="text-center text-sm wrap-anywhere text-muted-foreground">
        {viewer.email}
      </p>
      <a
        href="/account/status"
        className="rounded-[10px] bg-primary px-4 py-3 text-center text-sm font-semibold text-primary-foreground hover:bg-primary/90"
      >
        상태 다시 확인
      </a>
    </AuthFrame>
  )
}
