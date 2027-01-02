import type { Metadata } from "next"
import { headers } from "next/headers"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"

import { GoogleButton } from "@/components/common/google-button"
import { InviteJoin } from "@/components/forms/invite-join"
import { AuthFrame } from "@/components/sections/auth/auth-frame"
import { InAppNotice } from "@/components/sections/auth/in-app-notice"
import { LogoutButton } from "@/components/sections/auth/logout"
import { buttonVariants } from "@/components/ui/button"
import { siteConfig } from "@/config/site"
import { isKakaoTalk } from "@/lib/auth/in-app"
import { homeFor } from "@/lib/auth/navigation"
import { getInvitePreview, getViewer } from "@/lib/auth/session"
import { inviteToken } from "@/lib/validations/auth"

export const metadata: Metadata = { title: "회사 초대" }

export default async function InvitePage({
  params,
}: PageProps<"/invite/[token]">) {
  const { token } = await params
  if (inviteToken(token) !== token) notFound()
  const path = `/invite/${token}`
  const viewer = await getViewer()
  if (viewer.status === "signed-out") {
    const inApp = isKakaoTalk((await headers()).get("user-agent"))
    return (
      <AuthFrame
        title="회사 초대"
        description="Google 계정으로 로그인한 뒤 참여를 신청해 주세요."
      >
        {inApp ? (
          <InAppNotice url={new URL(path, siteConfig.url).href} />
        ) : (
          <GoogleButton next={path} />
        )}
      </AuthFrame>
    )
  }
  if (viewer.status === "applicant") {
    const company = await getInvitePreview(token)
    return (
      <AuthFrame
        title={company ? "회사 참여 신청" : "사용할 수 없는 초대"}
        description={
          company
            ? `${company}에 참여를 신청합니다.`
            : "초대 링크가 만료되었거나 꺼졌습니다. 새 링크를 받아 주세요."
        }
        footer={<LogoutButton />}
      >
        <p className="text-center text-sm wrap-anywhere text-muted-foreground">
          {viewer.email}
        </p>
        {company && <InviteJoin token={token} name={viewer.name} />}
      </AuthFrame>
    )
  }
  if (viewer.status !== "approved") redirect(homeFor(viewer.status))
  return (
    <AuthFrame
      title="이미 사용 중인 계정"
      description="계정 하나에는 공간 하나만 둡니다. 다른 회사에 참여하려면 다른 Google 계정으로 로그인해 주세요."
      footer={<LogoutButton />}
    >
      <p className="text-center text-sm wrap-anywhere text-muted-foreground">
        {viewer.email}
      </p>
      <Link href="/quotes" className={buttonVariants({ size: "lg" })}>
        내 공간으로 이동
      </Link>
    </AuthFrame>
  )
}
