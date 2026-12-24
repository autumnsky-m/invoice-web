import type { Metadata } from "next"

import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { TeamDirectory } from "@/components/sections/members/team-directory"
import { getTeam, requireMember } from "@/lib/auth/session"

export const metadata: Metadata = { title: "팀원 목록" }

export default async function TeamPage() {
  const { name, role, photo } = await requireMember()
  const teammates = await getTeam()
  return (
    <>
      <OperatorPageHeader title="팀원 목록" />
      <TeamDirectory viewer={{ name, role, photo }} teammates={teammates} />
    </>
  )
}
