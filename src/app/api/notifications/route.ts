import {
  notificationSchema,
  type NotificationResult,
} from "@/lib/home/notifications"
import { homeConnection } from "@/lib/home-store/connection"

function reply(value: NotificationResult) {
  return Response.json(value, {
    headers: { "Cache-Control": "private, no-store" },
  })
}

// 편집 화면을 다시 그리거나 저장 요청을 기다리게 하지 않도록 별도로 읽는다.
export async function GET() {
  try {
    const connection = await homeConnection()
    if (!connection.ok)
      return reply({
        ok: false,
        disconnected: connection.problem !== "unavailable",
      })
    const { data, error } = await connection.client.rpc("my_notifications")
    const parsed = notificationSchema.safeParse(data)
    if (!error && parsed.success)
      return reply({
        ok: true,
        feed: { ...parsed.data, approvalUrl: connection.approvalUrl },
      })
  } catch {
    // 응답과 세션은 기록하지 않는다.
  }
  return reply({ ok: false, disconnected: false })
}
