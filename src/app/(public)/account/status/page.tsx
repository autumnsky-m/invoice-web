import { CirclePause, Clock3, MailX } from "lucide-react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { GoogleMark } from "@/components/common/google-mark"
import { WorkspaceStart } from "@/components/forms/workspace-start"
import { ClosedSpaceActions } from "@/components/sections/auth/closed-space"
import { LogoutButton } from "@/components/sections/auth/logout"
import { getViewer } from "@/lib/auth/session"
import { homeFor } from "@/lib/auth/navigation"
import { AuthFrame } from "@/components/sections/auth/auth-frame"
import { formatKoreaDateTime } from "@/lib/format"

export const metadata: Metadata = { title: "가입 상태" }

const notices = {
  withdrawn: {
    title: "탈퇴한 계정입니다",
    description: "이 계정으로는 회사 문서를 열 수 없습니다.",
    detail: "다시 이용하려면 대표 관리자에게 문의해 주세요.",
    icon: CirclePause,
  },
  pending: {
    title: "승인 대기 중입니다",
    description:
      "관리자가 가입 신청을 검토하고 있습니다. 승인되면 견적서와 회의록을 관리할 수 있습니다.",
    detail: "승인이 끝나면 아래에서 상태를 다시 확인해 주세요.",
    icon: Clock3,
  },
  rejected: {
    title: "가입 신청이 거절되었습니다",
    description: "현재 계정으로는 회사 문서를 열 수 없습니다.",
    detail:
      "신청 정보는 거절 후 30일이 지나면 영구 삭제됩니다. 그 전에 대표 관리자가 직접 삭제할 수도 있습니다.",
    icon: MailX,
  },
  suspended: {
    title: "계정 이용이 중지되었습니다",
    description: "회사 문서와 공급자 정보에 대한 접근이 중지되었습니다.",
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
        title="시작하기"
        description="어떻게 쓸지 골라 주세요. 계정 하나에는 공간 하나만 둡니다."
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
        <WorkspaceStart name={viewer.name} />
      </AuthFrame>
    )
  if (viewer.status === "closed") {
    const personal = viewer.company.kind === "personal"
    const owner = viewer.role === "owner"
    return (
      <AuthFrame
        title={personal ? "계정 삭제 예정" : "회사 삭제 예정"}
        description={`${viewer.company.name}의 사용이 멈췄습니다.`}
        footer={footer}
      >
        <div className="rounded-xl bg-accent/60 p-4 text-sm leading-6 break-keep">
          <p>
            {formatKoreaDateTime(viewer.purgeAt)}에 모든 자료를 영구 삭제합니다.
            {owner
              ? " 그 전에는 취소할 수 있습니다."
              : " 취소는 대표 관리자만 할 수 있습니다."}
          </p>
        </div>
        <p className="text-center text-sm wrap-anywhere text-muted-foreground">
          {viewer.email}
        </p>
        <ClosedSpaceActions owner={owner} />
      </AuthFrame>
    )
  }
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
