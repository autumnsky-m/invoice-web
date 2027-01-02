"use client"

import { ChevronDown, History, Monitor, ShieldCheck } from "lucide-react"
import { useTransition } from "react"
import { toast } from "sonner"
import { GoogleMark } from "@/components/common/google-mark"
import { MemberAvatar } from "@/components/common/member-avatar"
import { Button } from "@/components/ui/button"
import { actionFallback } from "@/lib/action-fallback"
import type { AccountState } from "@/lib/auth/account"
import { signOutOthers } from "@/lib/auth/lifecycle"
import { formatKoreaDateTime } from "@/lib/format"
import type { Member } from "@/lib/members"
import { AiConnectionSettings } from "./ai-connection-settings"
import { CloseSpaceSection } from "./close-space-section"
import { MemberRoleBadge } from "./member-role-badge"
import { ProfileDialog } from "./profile-dialog"
import { TransferNotice } from "./transfer-notice"
import { WithdrawalSection } from "./withdrawal-section"
import { RecheckNotice } from "./role-dialog"

type Viewer = Pick<
  Member,
  "id" | "name" | "signupName" | "email" | "role" | "photo"
>

export function AccountSettings({
  viewer,
  account,
  company,
}: {
  viewer: Viewer
  account: AccountState
  company: { kind: "company" | "personal"; name: string }
}) {
  const personal = company.kind === "personal"
  const [busy, start] = useTransition()
  return (
    <div className="flex-1 bg-background/70 px-4 py-6 sm:p-7 lg:rounded-b-2xl lg:p-9">
      <div className="mx-auto grid max-w-2xl min-w-0 gap-5">
        <RecheckNotice rechecked={account.rechecked} />
        {account.transfer && !account.transfer.sender && (
          <TransferNotice
            transfer={account.transfer}
            verified={account.verified}
            rechecked={account.rechecked}
          />
        )}
        <section
          aria-label="프로필"
          className="min-w-0 divide-y rounded-2xl border bg-card px-5 shadow-xs sm:px-6"
        >
          <div className="flex flex-wrap items-center gap-4 py-6">
            <MemberAvatar
              name={viewer.name}
              photo={viewer.photo}
              className="size-16 text-xl"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-semibold wrap-anywhere">
                  {viewer.name}
                </h2>
                {!personal && <MemberRoleBadge role={viewer.role} />}
              </div>
              <p className="text-sm wrap-anywhere text-muted-foreground">
                가입 이름 <span className="ml-1.5">{viewer.signupName}</span>
              </p>
            </div>
            <ProfileDialog viewer={viewer} />
          </div>
          <div className="grid gap-3 py-5 text-sm sm:grid-cols-[8rem_1fr]">
            <h3 className="font-semibold">로그인 계정</h3>
            <div className="flex min-w-0 items-center gap-2">
              <GoogleMark />
              <span className="wrap-anywhere">{viewer.email}</span>
            </div>
          </div>
        </section>
        <AiConnectionSettings />
        <section
          aria-label="로그인 관리"
          className="min-w-0 divide-y rounded-2xl border bg-card px-5 shadow-xs sm:px-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 py-5">
            <div>
              <h2 className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="size-5 text-primary" aria-hidden />
                로그인 관리
              </h2>
              <p className="mt-1.5 text-sm leading-5 break-keep text-muted-foreground">
                지금 사용하는 브라우저만 로그인 상태로 유지합니다.
              </p>
            </div>
            <Button
              size="lg"
              variant="outline"
              className="max-sm:w-full"
              disabled={busy}
              onClick={() =>
                start(async () => {
                  if (await signOutOthers().catch(actionFallback(false)))
                    toast.success("다른 기기에서 로그아웃했습니다.")
                  else
                    toast.error(
                      "로그아웃하지 못했습니다. 잠시 후 다시 시도해 주세요."
                    )
                })
              }
            >
              {busy ? "로그아웃 중…" : "다른 기기 로그아웃"}
            </Button>
          </div>
          <details className="group text-sm">
            <summary className="flex cursor-pointer items-center gap-2 py-4 font-medium">
              <History aria-hidden className="size-4 text-muted-foreground" />
              최근 로그인 이력
              <ChevronDown
                aria-hidden
                className="ml-auto size-4 transition-transform group-open:rotate-180"
              />
            </summary>
            <ul className="space-y-3 pb-5">
              {account.logins?.map((item, i) => (
                <li
                  key={item.at + i}
                  className="flex flex-wrap items-center gap-2 text-muted-foreground"
                >
                  <Monitor aria-hidden className="size-4" />
                  <time className="tabular-nums" dateTime={item.at}>
                    {formatKoreaDateTime(item.at)}
                  </time>
                  <span
                    className={
                      item.current
                        ? "ml-auto font-medium text-primary"
                        : "ml-auto"
                    }
                  >
                    {item.current
                      ? "현재 기기"
                      : item.active
                        ? "로그인 중"
                        : "로그아웃"}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </section>
        {personal ? (
          <CloseSpaceSection
            personal
            name={company.name}
            rechecked={account.rechecked}
          />
        ) : (
          <WithdrawalSection
            id={viewer.id}
            owner={viewer.role === "owner"}
            rechecked={account.rechecked}
          />
        )}
      </div>
    </div>
  )
}
