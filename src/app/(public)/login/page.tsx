import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { GoogleButton } from "@/components/common/google-button"
import { AuthFrame } from "@/components/sections/auth/auth-frame"
import { homeFor, returnPath } from "@/lib/auth/navigation"
import { getViewer } from "@/lib/auth/session"

export const metadata: Metadata = { title: "로그인" }

const messages = {
  cancelled: "Google 로그인을 취소했습니다. 다시 시도할 수 있습니다.",
  callback:
    "로그인 요청이 만료되었거나 인증을 완료하지 못했습니다. 다시 시도해 주세요.",
  origin: "등록된 사이트 주소에서 로그인을 시작해 주세요.",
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
  return (
    <AuthFrame
      title="로그인"
      description="Google 계정으로 견적 관리에 로그인하세요."
    >
      {withdrawn === "done" || withdrawn === "queued" ? (
        <p role="status" className="rounded-xl bg-muted p-3 text-sm leading-6">
          회원 탈퇴가 완료되었습니다.{" "}
          {withdrawn === "queued"
            ? "남은 개인정보 삭제를 자동으로 재시도합니다. "
            : ""}
          다시 가입하려면 새로 승인을 받아야 합니다.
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
      <GoogleButton next={returnPath(next)} />
      <p className="text-sm leading-6 break-keep text-muted-foreground">
        처음 방문하셨나요? Google 인증 후 이름을 확인해 가입을 신청하세요. 대표
        관리자가 승인하면 이용할 수 있습니다.
      </p>
    </AuthFrame>
  )
}
