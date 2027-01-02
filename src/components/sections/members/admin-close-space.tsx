"use client"

import { useAdminDirectory } from "@/components/providers/admin-provider"
import { CloseSpaceSection } from "./close-space-section"

export function AdminCloseSpace({ name }: { name: string }) {
  const { rechecked } = useAdminDirectory()
  return (
    <div className="mt-6">
      <CloseSpaceSection personal={false} name={name} rechecked={rechecked} />
    </div>
  )
}
