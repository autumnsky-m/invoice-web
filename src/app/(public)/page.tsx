import { redirect } from "next/navigation"

import { homeFor } from "@/lib/auth/navigation"
import { getViewer } from "@/lib/auth/session"

export default async function HomePage() {
  redirect(homeFor((await getViewer()).status))
}
