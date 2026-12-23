"use server"

import type { WithdrawalMethod } from "@/lib/members"
import { answerPreviewTransfer } from "@/lib/mock/preview-access"

export async function respondToTransfer(
  id: string,
  action: "accept" | "reject",
  method: WithdrawalMethod | null
) {
  return answerPreviewTransfer(id, action, method)
}
