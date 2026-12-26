"use client"

import {
  ArrowRight,
  ChevronRight,
  Clock3,
  ShieldCheck,
  UserRoundCheck,
  UserRoundMinus,
} from "lucide-react"
import Link from "next/link"

import { MemberAvatar } from "@/components/common/member-avatar"
import { useAdminDirectory } from "@/components/providers/admin-provider"
import { formatDate, koreaDate } from "@/lib/format"
import { filterMembers } from "@/lib/members"
import { cn } from "@/lib/utils"

import { AdminHistory } from "./admin-history"

const metrics = [
  {
    status: "pending",
    label: "승인 대기",
    icon: Clock3,
    href: "/admin/users?status=pending",
  },
  {
    status: "approved",
    label: "이용 회원",
    icon: UserRoundCheck,
    href: "/admin/users?status=approved",
  },
  {
    status: "suspended",
    label: "이용 중지",
    icon: UserRoundMinus,
    href: "/admin/users?status=suspended",
  },
  {
    status: "admins",
    label: "관리자",
    icon: ShieldCheck,
    href: "/admin/roles?group=admins",
  },
] as const

export function AdminOverview() {
  const { members } = useAdminDirectory()
  const pending = filterMembers(members, "pending", "")
  return (
    <div className="grid grid-cols-1 gap-5 sm:gap-6">
      <h1 className="text-[26px] font-bold tracking-tight">관리 현황</h1>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
        {metrics.map(({ status, label, href, icon: Icon }) => {
          const count = members.filter((m) =>
            status === "admins"
              ? m.status === "approved" && m.role !== "member"
              : m.status === status
          ).length
          const highlight = status === "pending" && count > 0
          return (
            <Link
              key={status}
              href={href}
              className={cn(
                "group rounded-2xl border bg-card p-4 shadow-xs transition-colors hover:border-primary/50 sm:p-5",
                highlight && "border-primary/25 bg-accent/75"
              )}
            >
              <div
                className={cn(
                  "flex items-center gap-2 text-sm font-semibold text-muted-foreground",
                  highlight && "text-primary"
                )}
              >
                <Icon aria-hidden className="size-[18px]" />
                {label}
                <ChevronRight
                  aria-hidden
                  className="ml-auto size-4 opacity-60 group-hover:opacity-100"
                />
              </div>
              <p
                className={cn(
                  "mt-3 text-[28px] font-bold tracking-tight tabular-nums",
                  highlight && "text-primary"
                )}
              >
                {count}
                <span className="ml-1 text-sm font-medium">명</span>
              </p>
            </Link>
          )
        })}
      </div>
      <Link
        href="/account/mfa"
        className="flex items-center gap-3 rounded-xl border bg-card p-4 text-sm hover:border-primary/40"
      >
        <ShieldCheck className="size-5 shrink-0 text-primary" aria-hidden />
        <span className="grow leading-6 break-keep">
          <strong className="mr-2 font-semibold">Google OTP 관리</strong>
          <span className="text-muted-foreground">
            휴대폰을 분실해도 인증할 수 있도록 Google OTP 예비 기기를 등록해
            두세요.
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0" aria-hidden />
      </Link>
      <section className="rounded-2xl border bg-card px-4 shadow-xs sm:px-6">
        <div className="flex items-center justify-between gap-2 border-b py-5">
          <h2 className="text-lg font-bold tracking-tight">
            가입 승인 대기{" "}
            <span className="ml-1 text-primary">{pending.length}</span>
          </h2>
          <Link
            href="/admin/users?status=pending"
            className="flex items-center gap-1 text-sm font-medium text-primary"
          >
            전체 보기
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        {pending.length ? (
          <ul className="divide-y">
            {pending.slice(0, 5).map((member) => (
              <li key={member.id}>
                <Link
                  href={`/admin/users?status=pending#applicant-${member.id}`}
                  className="group flex items-center gap-3 py-4"
                >
                  <MemberAvatar
                    name={member.name}
                    photo={member.photo}
                    className="size-10"
                  />
                  <div className="grid min-w-0 flex-1 gap-1">
                    <span className="text-sm font-semibold wrap-anywhere group-hover:text-primary">
                      {member.signupName}
                    </span>
                    <span className="text-[13px] wrap-anywhere text-muted-foreground">
                      {member.email}
                    </span>
                    <span className="text-xs text-muted-foreground sm:hidden">
                      {formatDate(
                        koreaDate(new Date(member.requestedAt)),
                        "yyyy.MM.dd"
                      )}{" "}
                      신청
                    </span>
                  </div>
                  <span className="hidden text-[13px] text-muted-foreground tabular-nums sm:inline">
                    {formatDate(
                      koreaDate(new Date(member.requestedAt)),
                      "yyyy.MM.dd"
                    )}{" "}
                    신청
                  </span>
                  <span className="ml-1 flex items-center gap-1 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-primary sm:ml-5">
                    검토
                    <ChevronRight aria-hidden className="size-3.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-10 text-center text-sm text-muted-foreground">
            대기 중인 가입 신청이 없습니다.
          </p>
        )}
      </section>
      <section className="rounded-2xl border bg-card px-4 shadow-xs sm:px-6">
        <div className="flex items-center justify-between gap-2 border-b py-5">
          <h2 className="text-lg font-bold tracking-tight">최근 처리 이력</h2>
          <Link
            href="/admin/history"
            className="flex items-center gap-1 text-sm font-medium text-primary"
          >
            전체 보기
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <AdminHistory compact />
      </section>
    </div>
  )
}
