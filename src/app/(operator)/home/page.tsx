import type { Metadata } from "next"

import { HomeScreen } from "@/components/sections/home/home-screen"
import { requireMember } from "@/lib/auth/session"
import { koreaDate } from "@/lib/format"
import { readHome } from "@/lib/home-store/read"

export const metadata: Metadata = { title: "홈" }

export default async function HomePage() {
  const member = await requireMember()
  const today = koreaDate(new Date())
  return (
    <HomeScreen
      name={member.name}
      today={today}
      result={await readHome(today)}
    />
  )
}
