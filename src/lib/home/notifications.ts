import { z } from "zod"

export const notificationReceipt = z.object({
  memberId: z.guid(),
  checkedAt: z.iso.datetime({ offset: true }),
})

export const notificationSchema = notificationReceipt.extend({
  pending: z.int().nonnegative(),
  items: z.array(
    z.object({
      id: z.guid(),
      kind: z.enum(["event", "request", "confirmed", "rejected"]),
      title: z.string().nullable(),
      startsOn: z.iso.date(),
      endsOn: z.iso.date(),
      startsAt: z.string().nullable(),
      at: z.iso.datetime({ offset: true }),
      unread: z.boolean(),
    })
  ),
})

export type NotificationFeed = z.infer<typeof notificationSchema> & {
  approvalUrl: string | null
}
export type NotificationItem = NotificationFeed["items"][number]
export type NotificationResult =
  { ok: true; feed: NotificationFeed } | { ok: false; disconnected: boolean }

export function unreadCount(items: NotificationItem[]) {
  return items.filter((item) => item.unread).length
}
