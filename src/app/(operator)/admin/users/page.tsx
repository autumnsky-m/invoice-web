import { ArrowLeft } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { LogoMark } from "@/components/common/logo"
import {
  AdminRoleBadge,
  MemberDirectory,
} from "@/components/sections/members/member-directory"
import { buttonVariants } from "@/components/ui/button"
import { canManageMembers } from "@/lib/members"
import { getPreviewAccount } from "@/lib/mock/members"

import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "회원 관리" }

export default function AdminPage() {
  if (!canManageMembers(getPreviewAccount())) redirect("/quotes")
  return (
    <>
      <header className="flex min-h-16 items-center justify-between gap-2 border-b px-4 py-3 md:min-h-18 md:px-7">
        <div className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
          <LogoMark className="size-8 rounded-[10px]" />
          <span className="hidden sm:inline">견적 관리</span>
          <AdminRoleBadge />
        </div>
        <Link
          href="/quotes"
          className={cn(
            buttonVariants({
              variant: "outline",
              size: "lg",
              className: "max-sm:px-3",
            })
          )}
        >
          <ArrowLeft aria-hidden />
          프로젝트로
        </Link>
      </header>
      <MemberDirectory />
    </>
  )
}
