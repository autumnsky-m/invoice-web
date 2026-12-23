"use client"

import { useRef, useState } from "react"

import { useMemberPreview } from "@/components/providers/member-preview-provider"
import type { RoleCommand } from "@/lib/ownership"

import { RoleDialog } from "./role-dialog"
import { TransferNotice } from "./transfer-notice"

export function IncomingTransfer() {
  const { viewer, transfer } = useMemberPreview()
  const [command, setCommand] = useState<RoleCommand | null>(null)
  const notice = useRef<HTMLElement>(null)
  if (!transfer || viewer.id !== transfer.toId) return null
  return (
    <>
      <TransferNotice ref={notice} onAction={setCommand} />
      {command && (
        <RoleDialog
          command={command}
          onClose={() => setCommand(null)}
          returnFocus={() => notice.current}
        />
      )}
    </>
  )
}
