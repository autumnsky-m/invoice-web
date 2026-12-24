import { z } from "zod"
import { createAdminClient } from "@/lib/supabase/admin"
import { createSupabaseClient } from "@/lib/supabase/server"

export async function GET(
  _: Request,
  { params }: RouteContext<"/account/photo/[id]">
) {
  const { id } = await params
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
  }
  const missing = () => new Response(null, { status: 404, headers })
  if (!z.uuid().safeParse(id).success) return missing()
  const client = await createSupabaseClient()
  const visible = await client.rpc("profile_photo_visible", { p_photo: id })
  if (visible.error || visible.data !== true) return missing()
  const server = createAdminClient()
  const { data: path, error } = await server.rpc("profile_photo_path", {
    p_photo: id,
  })
  if (error || !path) return missing()
  const result = await server.storage.from("profile-photos").download(path)
  if (result.error || !result.data) return missing()
  return new Response(result.data, {
    headers: { ...headers, "Content-Type": "image/webp" },
  })
}
