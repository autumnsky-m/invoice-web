import type { Metadata } from "next"

import { PublicShell } from "@/components/layout/public-shell"
import { InvalidLink } from "@/components/sections/invalid-link"

export const metadata: Metadata = {
  title: "찾을 수 없음",
}

export default function NotFound() {
  return (
    <PublicShell>
      <InvalidLink />
    </PublicShell>
  )
}
