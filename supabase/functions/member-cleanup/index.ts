import { createClient } from "npm:@supabase/supabase-js@2.121.0"

type Task = { id: string; path: string | null; user_id: string | null }

// 호출자는 DB에서 한 번만 발급받은 티켓만 보낸다. 삭제 대상은 항상 서버의 큐에서 읽는다.
Deno.serve(async (request) => {
  const reply = (status: number) => new Response(null, { status })
  if (request.method !== "POST") return reply(405)
  if (Number(request.headers.get("content-length") ?? 0) > 256)
    return reply(413)
  const body = await request.json().catch(() => null)
  if (typeof body?.ticket !== "string" || !/^[a-f0-9-]{36}$/.test(body.ticket))
    return reply(403)
  const client = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    }
  )
  const { data, error } = await client.rpc("take_cleanup", {
    p_token: body.ticket,
  })
  if (error || !Array.isArray(data)) return reply(403)
  let failed = false
  for (const item of data as Task[]) {
    try {
      if (item.path) {
        const photo = await client.storage
          .from("profile-photos")
          .remove([item.path])
        if (photo.error) {
          failed = true
          continue
        }
      }
      if (item.user_id) {
        const account = await client.auth.admin.deleteUser(item.user_id)
        if (account.error && account.error.status !== 404) {
          failed = true
          continue
        }
      }
      const result = await client.rpc("finish_cleanup", { p_id: item.id })
      if (result.error) failed = true
    } catch {
      failed = true
    }
  }
  const unused = await client.rpc("unused_supplier_images")
  if (unused.error) failed = true
  else if (unused.data?.length) {
    const paths = unused.data.map((row: { path: string }) => row.path)
    const result = await client.storage.from("supplier-images").remove(paths)
    if (result.error) failed = true
  }
  return reply(failed ? 503 : 204)
})
