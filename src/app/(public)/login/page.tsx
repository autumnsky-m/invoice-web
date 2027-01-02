import type { Metadata } from "next"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { GoogleButton } from "@/components/common/google-button"
import { AuthFrame } from "@/components/sections/auth/auth-frame"
import { InAppNotice } from "@/components/sections/auth/in-app-notice"
import { siteConfig } from "@/config/site"
import { isKakaoTalk } from "@/lib/auth/in-app"
import { homeFor, loginPath, returnPath } from "@/lib/auth/navigation"
import { getViewer } from "@/lib/auth/session"

export const metadata: Metadata = { title: "로그인" }

const messages = {
  cancelled: "Google 로그인을 취소했습니다. 다시 시도할 수 있습니다.",
  callback:
    "로그인 요청이 만료되었거나 인증을 완료하지 못했습니다. 다시 시도해 주세요.",
  origin: "등록된 사이트 주소에서 로그인을 시작해 주세요.",
  expired:
    "로그인이 끊겼습니다. 다시 로그인하면 이어서 작업할 수 있습니다. 작성하던 견적·회의록은 그 화면의 [불러오기]로 되살릴 수 있습니다.",
  service: "계정 정보를 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.",
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const viewer = await getViewer()
  const { error, next, withdrawn } = await searchParams
  if (viewer.status === "approved") redirect(returnPath(next))
  if (viewer.status !== "signed-out" && viewer.status !== "unavailable")
    redirect(homeFor(viewer.status))
  const key = viewer.status === "unavailable" ? "service" : error
  const message =
    typeof key === "string" && Object.hasOwn(messages, key)
      ? messages[key as keyof typeof messages]
      : null
  const inApp = isKakaoTalk((await headers()).get("user-agent"))
  const path = returnPath(next)
  const loginUrl = new URL(
    loginPath(new URL(path, siteConfig.url).href),
    siteConfig.url
  ).href
  return (
    <AuthFrame
      title="로그인"
      description="Google 계정으로 업무 관리에 로그인하세요."
    >
      {withdrawn === "done" || withdrawn === "queued" ? (
        <p role="status" className="rounded-xl bg-muted p-3 text-sm leading-6">
          회원 탈퇴가 완료되었습니다.{" "}
          {withdrawn === "queued"
            ? "남은 개인정보 삭제를 자동으로 재시도합니다. "
            : ""}
          다시 로그인하면 새로 시작할 수 있습니다.
        </p>
      ) : null}
      {message && (
        <p
          role="alert"
          className="rounded-xl bg-muted p-3 text-sm leading-6 break-keep"
        >
          {message}
        </p>
      )}
      {inApp ? <InAppNotice url={loginUrl} /> : <GoogleButton next={path} />}
      <p className="text-sm leading-6 break-keep text-muted-foreground">
        처음 방문하셨나요? 로그인한 뒤 회사를 만들거나, 초대를 받아 참여하거나,
        개인용으로 시작할 수 있습니다.
      </p>
    </AuthFrame>
  )
}
