import type { Metadata } from "next"

import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { TeamDirectory } from "@/components/sections/members/team-directory"
import { getPreviewTeammates } from "@/lib/mock/preview-access"

export const metadata: Metadata = { title: "팀원 목록" }

export default async function TeamPage() {
  const teammates = await getPreviewTeammates()
  return (
    <>
      <OperatorPageHeader title="팀원 목록" />
      <TeamDirectory teammates={teammates} />
    </>
  )
}
