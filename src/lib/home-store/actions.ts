"use server"

import { notificationReceipt } from "@/lib/home/notifications"
import { scheduleMembers } from "@/lib/schedule/rpc"
import { homeConnection } from "./connection"

export async function seeNotifications(input: unknown) {
  const receipt = notificationReceipt.safeParse(input)
  if (!receipt.success) return false
  try {
    const connection = await homeConnection()
    if (!connection.ok) return false
    const { data, error } = await connection.client.rpc("see_notifications", {
      p_member: receipt.data.memberId,
      p_until: receipt.data.checkedAt,
    })
    return !error && data === true
  } catch {
    return false
  }
}

export async function readEventMembers() {
  try {
    const connection = await homeConnection()
    if (!connection.ok)
      return { ok: false, problem: connection.problem } as const
    const { data, error } = await connection.client.rpc("company_members")
    const members = scheduleMembers.safeParse(data)
    if (!error && members.success)
      return { ok: true, members: members.data } as const
  } catch {
    // 견적 입력은 그대로 두고 다시 시도할 수 있게 한다.
  }
  return { ok: false, problem: "failed" } as const
}
