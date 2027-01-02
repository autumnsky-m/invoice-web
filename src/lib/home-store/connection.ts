import "server-only"

import { getViewer } from "@/lib/auth/session"
import { createSupabaseClient } from "@/lib/supabase/server"

export async function homeConnection() {
  const viewer = await getViewer()
  if (viewer.status === "unavailable")
    return { ok: false, problem: "unavailable" } as const
  if (viewer.status !== "approved")
    return { ok: false, problem: "not_approved" } as const
  return {
    ok: true,
    client: await createSupabaseClient(),
    space: viewer.company.name,
    approvalUrl: "/leave?tab=approve",
  } as const
}
